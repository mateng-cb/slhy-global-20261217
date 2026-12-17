import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // 10 号工单 Docker 部署：standalone 输出（容器内 HOSTNAME=0.0.0.0）
  output: 'standalone',
  images: {
    // Strapi 媒体直链（01 票先用 <img>，09/11 票评估 next/image 远程优化）
    remotePatterns: [
      { protocol: 'http', hostname: 'localhost', port: '1337' },
    ],
  },
};

export default nextConfig;
