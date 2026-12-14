#!/usr/bin/env python3
"""生成一段合成测试视频：两队圆点球员 + 白色飞盘，用于验证检测管线。
用法：python3 make_sample.py [out.mp4]
"""
import sys
import cv2
import numpy as np

W, H, FPS, SECONDS = 640, 360, 25, 6
RED = (60, 60, 220)
BLUE = (220, 90, 60)
DISC = (240, 240, 240)


def holder_pos(t, players):
    """当前持盘者索引随时间切换。"""
    if t < FPS * 3:
        return players[0]
    return players[1]


def main():
    out = sys.argv[1] if len(sys.argv) > 1 else "sample-match.mp4"
    writer = cv2.VideoWriter(out, cv2.VideoWriter_fourcc(*"mp4v"), FPS, (W, H))

    red = [(120, 180), (240, 160)]
    blue = [(420, 180), (540, 160)]

    for f in range(FPS * SECONDS):
        t = f / FPS
        frame = np.full((H, W, 3), (40, 90, 50), np.uint8)
        cv2.line(frame, (W // 2, 0), (W // 2, H), (200, 200, 200), 2)

        # 球员明显摆动，保证前景差分能抓到
        for i, (x, y) in enumerate(red):
            xx = int(x + 30 * np.sin(t * 1.5 + i))
            cv2.circle(frame, (xx, y), 18, RED, -1)
        for i, (x, y) in enumerate(blue):
            xx = int(x + 30 * np.sin(t * 1.5 + i + 2))
            cv2.circle(frame, (xx, y), 18, BLUE, -1)

        # 飞盘跟随当前持盘者：前 3 秒在红队 0，之后传给红队 1
        if t < 3:
            hx, hy = red[0]
        else:
            hx, hy = red[1]
        hx = int(hx + 30 * np.sin(t * 1.5))
        cv2.circle(frame, (hx, hy - 26), 8, DISC, -1)

        writer.write(frame)

    writer.release()
    print(f"wrote {out}")


if __name__ == "__main__":
    main()
