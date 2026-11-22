import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  transpilePackages: ['@repo/ui', 'tamagui', '@tamagui/core', '@tamagui/web'],
}

export default nextConfig
