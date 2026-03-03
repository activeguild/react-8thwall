# Image Tracking with Next.js + React Three Fiber + 8thwall Engine

**Date:** 2026-03-03
**Status:** Approved

## Overview

8thwall のオープンソースエンジン（Bazel ビルド）を使い、Next.js + React Three Fiber で画像トラッキングを実現する。`test.png` を検出したときに `Fox.glb` を3D表示する。

## Engine

- ソース: `https://github.com/8thwall/8thwall` (open-source)
- ビルド & サーブ: `bazel run --platforms=//bzl:wasm32 //reality/app/xr/js:serve-xr`
- エンジン URL: `https://localhost:8888/reality/app/xr/js/xr.js`
- APIキー不要（ローカルホスト自己ホスト）

## Architecture

```
[Browser]
  ├── Next.js App Router (layout.tsx)
  │     └── <Script> → https://localhost:8888/reality/app/xr/js/xr.js
  │
  └── page.tsx
        └── <ARScene>
              ├── <canvas ref={canvasRef}>   ← XR8 + R3F 共有キャンバス
              └── <Canvas frameloop="never" gl={canvasRef}>
                    ├── r3fPipelineModule    ← onRender で advance()
                    ├── <PerspectiveCamera>  ← XR8 射影行列を同期
                    └── <ImageTargetController name="test">
                          └── <FoxModel>    ← Fox.glb (visible制御)
```

## Data Flow

```
XR8.run(canvas)
  → onRender()            → r3f.advance()     # R3F描画をXR8がドライブ
  → reality.imagefound    → setState()         # Fox表示・位置設定
  → reality.imageupdated  → setState()         # 位置・回転・スケール更新
  → reality.imagelost     → setState()         # Fox非表示
```

## Directory Structure

```
react-8thwall/
├── public/
│   ├── test.png                         # 配置済み（画像ターゲット元画像）
│   ├── test-target.json                 # image-target-cli で生成
│   └── Fox.glb                          # 配置済み（表示する3Dモデル）
├── app/
│   ├── layout.tsx                       # XR8 Script タグ・HTTPS設定
│   └── page.tsx                         # ARScene をマウント
├── components/
│   ├── ARScene.tsx                      # Canvas + XR8 初期化・統合
│   ├── FoxModel.tsx                     # useGLTF で Fox.glb 表示
│   └── ImageTargetController.tsx        # XR8イベント → React state
├── hooks/
│   └── useXR8.ts                        # xrloaded 待機 + XR8.run()
├── lib/
│   └── r3fPipelineModule.ts             # XR8 pipeline で advance() 呼び出し
└── next.config.ts                       # HTTPS / Security headers
```

## Key Implementation Details

### 1. Script Loading (layout.tsx)
```tsx
<Script
  src="https://localhost:8888/reality/app/xr/js/xr.js"
  strategy="beforeInteractive"
/>
```
Bazel サーバーは HTTPS のため、Next.js も HTTPS で起動する必要がある（カメラ権限）。

### 2. Image Target Data Generation
`test.png` から画像ターゲットデータを生成：
```bash
bazel run //apps/image-target-cli -- --input test.png --output public/test-target.json
```
生成した `test-target.json` を `public/` に配置。

### 3. XR8 Initialization (useXR8.ts)
```ts
const onxrloaded = () => {
  XR8.XrController.configure({
    disableWorldTracking: true,
    imageTargetData: [targetJson],
  })
  XR8.addCameraPipelineModules([
    XR8.GlTextureRenderer.pipelineModule(),
    r3fPipelineModule(advance),
    imageTargetPipelineModule(setTargetState),
  ])
  XR8.run({ canvas })
}
window.XR8 ? onxrloaded() : window.addEventListener('xrloaded', onxrloaded)
```

### 4. R3F Pipeline Module (r3fPipelineModule.ts)
```ts
const r3fPipelineModule = (advance: (timestamp: number) => void) => ({
  name: 'r3f-pipeline',
  onRender: () => advance(performance.now() / 1000),
})
```

### 5. Camera Projection Matrix Sync
```tsx
// ImageTargetController.tsx 内
useFrame(({ camera, gl }) => {
  const { processCpuResult } = XR8.XrController
  if (processCpuResult?.reality?.projection) {
    camera.projectionMatrix.fromArray(processCpuResult.reality.projection)
  }
})
```

### 6. Image Target Events (ImageTargetController.tsx)
```tsx
reality.imagefound  → { position, rotation, scale, visible: true }
reality.imageupdated → { position, rotation, scale }
reality.imagelost   → { visible: false }
```

## Dependencies

```json
{
  "next": "^15",
  "react": "^19",
  "three": "^0.172",
  "@react-three/fiber": "^9",
  "@react-three/drei": "^10",
  "typescript": "^5"
}
```

## HTTPS Setup

カメラアクセスには HTTPS が必須。開発時は `next dev --experimental-https` を使用。

## Prerequisites

1. `github.com/8thwall/8thwall` リポジトリを clone し Bazel でビルド済みであること
2. `bazel run --platforms=//bzl:wasm32 //reality/app/xr/js:serve-xr` が起動中であること
3. `test.png` と `Fox.glb` が `public/` に配置済みであること
4. `image-target-cli` で `test-target.json` を生成済みであること
