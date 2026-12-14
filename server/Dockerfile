# 后端镜像：Node 22 + 系统 Python(OpenCV/NumPy) + ffmpeg
# 构建上下文为 server/ 目录（见仓库根 render.yaml 的 dockerContext）。
FROM node:22-slim

WORKDIR /app

# python3-opencv / python3-numpy 为系统包，避免在镜像里编译 OpenCV；
# ffmpeg 供后续抽帧/转码使用。
RUN apt-get update \
 && apt-get install -y --no-install-recommends \
      python3 python3-opencv python3-numpy ffmpeg \
 && rm -rf /var/lib/apt/lists/*

COPY package*.json ./
RUN npm install --omit=dev

COPY . .

ENV PORT=3000 \
    HOST=0.0.0.0 \
    CORS_ORIGIN=*

EXPOSE 3000
CMD ["node", "src/index.js"]
