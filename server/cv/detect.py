#!/usr/bin/env python3
"""
视频分析原型：启发式计算机视觉检测。

输入：比赛视频文件（MP4/MOV 等 ffmpeg 可解码格式）。
输出：兼容后端事件引擎的事件流 JSON。

检测思路（规则原型，非训练模型）：
  1. 抽帧：按采样帧率读取画面。
  2. 球员：背景差分得到运动轮廓，按面积过滤，最近邻匹配生成追踪 ID。
  3. 分队：按追踪点在画面中的左右半区归属 A / B 队（改进方向：球衣颜色聚类）。
  4. 飞盘：HSV 阈值识别白色 / 黄色小圆形低饱和色块。
  5. 传盘推断：飞盘最近的球员即当前持盘者；持盘者在同队内切换记为一次成功传盘；
     飞盘丢失若干帧记为一次失误。

限制（务必知悉）：
  - 只能给出粗略的人数、追踪 ID 与传盘/回合估计，不能识别真实姓名、号码；
  - 遮挡、远距离、相似配色会导致误检；战术识别与比分推断暂未实现；
  - 这是可运行的原型管线，精度需要后续替换为训练好的检测模型。

用法：
  python3 detect.py <video_file> [--fps 5] [--out events.json]
"""
import argparse
import json
import math
import sys
import time

import cv2
import numpy as np

MIN_PLAYER_AREA = 200
MAX_PLAYER_AREA = 12000
MIN_DISC_AREA = 12
MAX_DISC_AREA = 500
TRACK_DIST = 70          # 跨帧匹配最大距离（像素）
POSSESS_RADIUS = 55      # 判定飞盘属于某球员的距离（像素）
LOST_FRAMES = 6          # 飞盘丢失多少帧记为失误


def detect_players(mask, frame_w):
    """从前景掩码中提取球员轮廓与质心。"""
    blobs = []
    contours, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    for c in contours:
        area = cv2.contourArea(c)
        if not (MIN_PLAYER_AREA <= area <= MAX_PLAYER_AREA):
            continue
        x, y, w, h = cv2.boundingRect(c)
        cx, cy = x + w / 2, y + h / 2
        blobs.append({"x": cx, "y": cy, "area": area, "w": w, "h": h})
    return blobs


def detect_disc(frame_hsv, frame_bgr):
    """识别白色 / 黄色小圆形色块作为飞盘候选。"""
    h, s, v = cv2.split(frame_hsv)
    white = cv2.inRange(frame_hsv, (0, 0, 185), (180, 70, 255))
    yellow = cv2.inRange(frame_hsv, (18, 90, 170), (38, 255, 255))
    mask = cv2.bitwise_or(white, yellow)
    mask = cv2.morphologyEx(mask, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    contours, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    best = None
    for c in contours:
        area = cv2.contourArea(c)
        if not (MIN_DISC_AREA <= area <= MAX_DISC_AREA):
            continue
        perimeter = cv2.arcLength(c, True)
        if perimeter == 0:
            continue
        circularity = 4 * math.pi * area / (perimeter ** 2)
        if circularity < 0.35:
            continue
        x, y, w, h = cv2.boundingRect(c)
        cand = {"x": x + w / 2, "y": y + h / 2, "area": area, "circularity": circularity}
        if best is None or area > best["area"]:
            best = cand
    return best


def assign_team(track, frame_w):
    return "A" if track["x"] < frame_w / 2 else "B"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("video")
    ap.add_argument("--fps", type=float, default=5.0)
    ap.add_argument("--out", default="")
    args = ap.parse_args()

    cap = cv2.VideoCapture(args.video)
    if not cap.isOpened():
        print(json.dumps({"error": "cannot open video", "events": []}))
        sys.exit(1)

    src_fps = cap.get(cv2.CAP_PROP_FPS) or 25.0
    frame_step = max(1, round(src_fps / args.fps))
    frame_w = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
    frame_h = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))

    bg = cv2.createBackgroundSubtractorMOG2(history=60, detectShadows=False)
    tracks = {}          # id -> {x,y,team,lastSeen,seen}
    next_id = 1
    possessor = None     # track id 当前持盘者
    lost = 0
    events = []
    frame_idx = 0
    sampled = 0

    while True:
        ok, frame = cap.read()
        if not ok:
            break
        if frame_idx % frame_step != 0:
            frame_idx += 1
            continue
        frame_idx += 1
        sampled += 1

        mask = bg.apply(frame, learningRate=0.01)
        mask = cv2.morphologyEx(mask, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
        mask = cv2.morphologyEx(mask, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8))
        players = detect_players(mask, frame_w)

        # 最近邻追踪匹配
        unmatched = set(tracks.keys())
        for blob in players:
            best_id, best_d = None, TRACK_DIST
            for tid in unmatched:
                t = tracks[tid]
                d = math.hypot(blob["x"] - t["x"], blob["y"] - t["y"])
                if d < best_d:
                    best_id, best_d = tid, d
            if best_id is not None:
                t = tracks[best_id]
                t["x"], t["y"] = blob["x"], blob["y"]
                t["lastSeen"] = sampled
                t["seen"] += 1
                unmatched.discard(best_id)
            else:
                tid = next_id
                next_id += 1
                tracks[tid] = {"x": blob["x"], "y": blob["y"],
                               "team": "A" if blob["x"] < frame_w / 2 else "B",
                               "lastSeen": sampled, "seen": 1}
                unmatched.discard(tid)

        hsv = cv2.cvtColor(frame, cv2.COLOR_BGR2HSV)
        disc = detect_disc(hsv, frame)
        ts = round(frame_idx / src_fps, 2)

        if disc is None:
            lost += 1
            if possessor is not None and lost >= LOST_FRAMES:
                events.append({"type": "drop", "side": tracks[possessor]["team"],
                               "player": f"P{possessor}", "t": ts})
                possessor = None
            continue

        lost = 0
        # 找飞盘最近的球员
        near = None
        near_d = POSSESS_RADIUS
        for tid, t in tracks.items():
            d = math.hypot(disc["x"] - t["x"], disc["y"] - t["y"])
            if d < near_d:
                near, near_d = tid, d

        if near is None:
            continue
        if possessor is None:
            possessor = near
            tracks[near]["team"] = assign_team(tracks[near], frame_w)
            continue

        if near != possessor:
            thrower, receiver = possessor, near
            if tracks[thrower]["team"] == tracks[receiver]["team"]:
                events.append({
                    "type": "pass", "side": tracks[receiver]["team"],
                    "player": f"P{thrower}", "target": f"P{receiver}",
                    "outcome": "complete", "t": ts,
                })
            else:
                events.append({
                    "type": "turnover", "side": tracks[thrower]["team"], "t": ts,
                })
            possessor = near

    cap.release()

    passes = [e for e in events if e["type"] == "pass"]
    drops = [e for e in events if e["type"] == "drop"]
    summary = {
        "frames": sampled,
        "trackedPlayers": len(tracks),
        "passes": len(passes),
        "drops": len(drops),
        "engine": "cv-heuristic",
    }
    result = {"events": events, "summary": summary}

    if args.out:
        with open(args.out, "w", encoding="utf-8") as f:
            json.dump(result, f, ensure_ascii=False, indent=2)
    print(json.dumps(result, ensure_ascii=False))


if __name__ == "__main__":
    main()
