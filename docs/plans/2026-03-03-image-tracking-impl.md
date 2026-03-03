# Image Tracking Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Next.js 15 + React Three Fiber で 8thwall Bazel エンジンを使った画像トラッキングアプリを作る。`test.png` 検出時に `Fox.glb` を表示する。

**Architecture:** XR8 カメラフィードを背景キャンバス、R3F を前景透明キャンバスとしてオーバーレイする2キャンバス方式。R3F は `frameloop="never"` で XR8 パイプラインの `onRender` から `advance()` を呼んでレンダリングを駆動。カメラ射影行列は XR8 から毎フレーム同期。

**Tech Stack:** Next.js 15, React 19, TypeScript, Three.js 0.172, @react-three/fiber 9, @react-three/drei 10, 8thwall engine (Bazel local)

---

## 前提条件の確認

以下が満たされていること:
1. `github.com/8thwall/8thwall` を clone して Bazel でビルド済み
2. `bazel run --platforms=//bzl:wasm32 //reality/app/xr/js:serve-xr` が起動中 (`https://localhost:8888/reality/app/xr/js/xr.js` でアクセス可能)
3. `image-target-cli` で `test.png` から `test-target.json` を生成済み

---

## Task 1: Next.js プロジェクト作成

**Files:**
- Create: (プロジェクトルートを初期化)

**Step 1: create-next-app を実行**

```bash
cd /Users/j1ngzoue/projects/react-8thwall
npx create-next-app@latest . \
  --typescript \
  --app \
  --no-tailwind \
  --no-eslint \
  --no-src-dir \
  --import-alias "@/*"
```

プロンプトはすべてデフォルト（Enter）で進める。

**Step 2: 生成されたファイルを確認**

```bash
ls -la
```

Expected: `app/`, `public/`, `next.config.ts`, `package.json`, `tsconfig.json` が存在する。

---

## Task 2: 依存パッケージのインストール

**Files:**
- Modify: `package.json`

**Step 1: Three.js + R3F をインストール**

```bash
npm install three @react-three/fiber @react-three/drei
npm install -D @types/three
```

**Step 2: インストール確認**

```bash
cat package.json | grep -E '"three|@react-three'
```

Expected:
```
"three": "^0.172.0",
"@react-three/fiber": "^9.x.x",
"@react-three/drei": "^10.x.x"
```

---

## Task 3: 型定義ファイルの作成 (XR8 グローバル)

**Files:**
- Create: `types/xr8.d.ts`

**Step 1: XR8 グローバル型定義を作成**

```typescript
// types/xr8.d.ts
export {}

declare global {
  interface Window {
    XR8: {
      addCameraPipelineModules: (modules: XR8PipelineModule[]) => void
      GlTextureRenderer: {
        pipelineModule: () => XR8PipelineModule
      }
      XrController: {
        configure: (config: XR8ControllerConfig) => void
        pipelineModule: () => XR8PipelineModule
      }
      run: (config: XR8RunConfig) => void
    }
    XRExtras?: unknown
  }

  interface XR8PipelineModule {
    name: string
    onStart?: (args: { canvas: HTMLCanvasElement }) => void
    onRender?: (args: XR8RenderArgs) => void
    onProcessCpu?: (args: XR8CpuArgs) => void
    listeners?: Array<{ event: string; process: (detail: unknown) => void }>
  }

  interface XR8ControllerConfig {
    disableWorldTracking?: boolean
    imageTargetData?: unknown[]
  }

  interface XR8RunConfig {
    canvas: HTMLCanvasElement
  }

  interface XR8RenderArgs {
    processCpuResult?: {
      reality?: {
        projection?: number[]
      }
    }
  }

  interface XR8CpuArgs {
    processCpuResult?: {
      reality?: {
        projection?: number[]
      }
    }
  }

  interface XR8ImageTargetDetail {
    name: string
    position: { x: number; y: number; z: number }
    rotation: { x: number; y: number; z: number; w: number }
    scale: number
  }
}
```

**Step 2: tsconfig.json に types ディレクトリを追加**

`tsconfig.json` の `include` に `"types/**/*.d.ts"` が含まれているか確認。なければ追加:

```json
{
  "include": ["next-env.d.ts", "**/*.ts", "**/*.tsx", "types/**/*.d.ts", ".next/types/**/*.ts"]
}
```

**Step 3: 型チェック**

```bash
npx tsc --noEmit
```

Expected: エラーなし（または XR8 に関係しないエラーのみ）

---

## Task 4: next.config.ts を設定

**Files:**
- Modify: `next.config.ts`

**Step 1: HTTPS と CORP ヘッダーを設定**

カメラアクセスには HTTPS が必要。開発時は `--experimental-https` フラグで対応。
XR8 の Bazel サーバーを外部スクリプトとして許可するため CSP も設定。

```typescript
// next.config.ts
import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
          { key: 'Cross-Origin-Embedder-Policy', value: 'require-corp' },
        ],
      },
    ]
  },
}

export default nextConfig
```

**Step 2: ビルド確認**

```bash
npx tsc --noEmit
```

Expected: エラーなし

---

## Task 5: `public/` に必要ファイルを配置

**Files:**
- `public/test.png` (配置済みであること)
- `public/Fox.glb` (配置済みであること)
- `public/test-target.json` (image-target-cli で生成)

**Step 1: ファイル確認**

```bash
ls public/
```

Expected: `test.png`, `Fox.glb`, `test-target.json` が存在する

`test-target.json` がない場合は 8thwall の `image-target-cli` で生成:

```bash
# github.com/8thwall/8thwall リポジトリ内で実行
bazel run //apps/image-target-cli -- \
  --input /Users/j1ngzoue/projects/react-8thwall/public/test.png \
  --output /Users/j1ngzoue/projects/react-8thwall/public/test-target.json
```

---

## Task 6: R3F パイプラインモジュールの作成

**Files:**
- Create: `lib/r3fPipelineModule.ts`

XR8 パイプラインの `onRender` で R3F の `advance()` を呼ぶモジュール。
また、カメラ射影行列を XR8 から同期する。

**Step 1: モジュールを作成**

```typescript
// lib/r3fPipelineModule.ts
import * as THREE from 'three'

type AdvanceFn = (timestamp: number) => void
type GetCameraFn = () => THREE.Camera | null

export function createR3fPipelineModule(
  getAdvance: () => AdvanceFn | null,
  getCamera: GetCameraFn,
): XR8PipelineModule {
  return {
    name: 'r3f-pipeline',
    onRender: ({ processCpuResult }) => {
      // カメラ射影行列を XR8 から同期
      const projection = processCpuResult?.reality?.projection
      if (projection) {
        const camera = getCamera()
        if (camera) {
          camera.projectionMatrix.fromArray(projection)
          ;(camera as THREE.PerspectiveCamera).projectionMatrixInverse
            .copy(camera.projectionMatrix)
            .invert()
        }
      }

      // R3F のレンダリングを駆動
      const advance = getAdvance()
      if (advance) {
        advance(performance.now() / 1000)
      }
    },
  }
}
```

**Step 2: 型チェック**

```bash
npx tsc --noEmit
```

Expected: エラーなし

---

## Task 7: 画像ターゲット パイプラインモジュールの作成

**Files:**
- Create: `lib/imageTargetPipelineModule.ts`

XR8 の `reality.imagefound/updated/lost` イベントを React state にブリッジするモジュール。

**Step 1: モジュールと型を作成**

```typescript
// lib/imageTargetPipelineModule.ts
export interface ImageTargetState {
  visible: boolean
  position: { x: number; y: number; z: number }
  rotation: { x: number; y: number; z: number; w: number }
  scale: number
}

export const DEFAULT_TARGET_STATE: ImageTargetState = {
  visible: false,
  position: { x: 0, y: 0, z: 0 },
  rotation: { x: 0, y: 0, z: 0, w: 1 },
  scale: 1,
}

type SetStateFn = (state: ImageTargetState) => void

export function createImageTargetPipelineModule(
  targetName: string,
  setState: SetStateFn,
): XR8PipelineModule {
  return {
    name: 'image-target-pipeline',
    listeners: [
      {
        event: 'reality.imagefound',
        process: (detail) => {
          const d = detail as XR8ImageTargetDetail
          if (d.name !== targetName) return
          setState({
            visible: true,
            position: d.position,
            rotation: d.rotation,
            scale: d.scale,
          })
        },
      },
      {
        event: 'reality.imageupdated',
        process: (detail) => {
          const d = detail as XR8ImageTargetDetail
          if (d.name !== targetName) return
          setState({
            visible: true,
            position: d.position,
            rotation: d.rotation,
            scale: d.scale,
          })
        },
      },
      {
        event: 'reality.imagelost',
        process: (detail) => {
          const d = detail as XR8ImageTargetDetail
          if (d.name !== targetName) return
          setState((prev: ImageTargetState) => ({ ...prev, visible: false }))
        },
      },
    ],
  }
}
```

**注意:** `setState` の型を `(state: ImageTargetState) => void` と `(fn: (prev: ImageTargetState) => ImageTargetState) => void` の両方に対応するため、`reality.imagelost` では関数形式を使う。型を修正:

```typescript
type SetStateFn = (state: ImageTargetState | ((prev: ImageTargetState) => ImageTargetState)) => void
```

**Step 2: 型チェック**

```bash
npx tsc --noEmit
```

Expected: エラーなし

---

## Task 8: useXR8 フックの作成

**Files:**
- Create: `hooks/useXR8.ts`

XR8 の `xrloaded` イベント待機 → 初期化 → `XR8.run()` を行うフック。

**Step 1: フックを作成**

```typescript
// hooks/useXR8.ts
'use client'

import { useEffect, useRef, MutableRefObject } from 'react'
import { createR3fPipelineModule } from '@/lib/r3fPipelineModule'
import {
  createImageTargetPipelineModule,
  ImageTargetState,
  DEFAULT_TARGET_STATE,
} from '@/lib/imageTargetPipelineModule'
import * as THREE from 'three'

interface UseXR8Options {
  canvasRef: MutableRefObject<HTMLCanvasElement | null>
  targetName: string
  onTargetStateChange: (state: ImageTargetState) => void
  getCameraRef: () => THREE.Camera | null
  getAdvanceRef: () => ((timestamp: number) => void) | null
}

export function useXR8({
  canvasRef,
  targetName,
  onTargetStateChange,
  getCameraRef,
  getAdvanceRef,
}: UseXR8Options) {
  const initializedRef = useRef(false)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || initializedRef.current) return

    const targetJson = fetch('/test-target.json').then((r) => r.json())

    const initXR8 = async () => {
      if (!window.XR8 || initializedRef.current) return
      initializedRef.current = true

      const targetData = await targetJson

      window.XR8.XrController.configure({
        disableWorldTracking: true,
        imageTargetData: [targetData],
      })

      window.XR8.addCameraPipelineModules([
        window.XR8.GlTextureRenderer.pipelineModule(),
        window.XR8.XrController.pipelineModule(),
        createImageTargetPipelineModule(targetName, onTargetStateChange),
        createR3fPipelineModule(getAdvanceRef, getCameraRef),
      ])

      window.XR8.run({ canvas })
    }

    if (window.XR8) {
      initXR8()
    } else {
      window.addEventListener('xrloaded', initXR8, { once: true })
    }

    return () => {
      window.removeEventListener('xrloaded', initXR8)
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
}
```

**Step 2: 型チェック**

```bash
npx tsc --noEmit
```

Expected: エラーなし

---

## Task 9: FoxModel コンポーネントの作成

**Files:**
- Create: `components/FoxModel.tsx`

`Fox.glb` を `useGLTF` で読み込み、画像ターゲットの位置/回転/スケールに合わせて表示する R3F コンポーネント。

**Step 1: コンポーネントを作成**

```tsx
// components/FoxModel.tsx
'use client'

import { useRef } from 'react'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { ImageTargetState } from '@/lib/imageTargetPipelineModule'

interface FoxModelProps {
  targetState: ImageTargetState
}

export function FoxModel({ targetState }: FoxModelProps) {
  const { scene } = useGLTF('/Fox.glb')
  const groupRef = useRef<THREE.Group>(null)

  const { visible, position, rotation, scale } = targetState

  if (!visible) return null

  return (
    <group
      ref={groupRef}
      position={[position.x, position.y, position.z]}
      quaternion={new THREE.Quaternion(rotation.x, rotation.y, rotation.z, rotation.w)}
      scale={[scale, scale, scale]}
    >
      <primitive object={scene} />
    </group>
  )
}

useGLTF.preload('/Fox.glb')
```

**Step 2: 型チェック**

```bash
npx tsc --noEmit
```

Expected: エラーなし

---

## Task 10: ARScene コンポーネントの作成

**Files:**
- Create: `components/ARScene.tsx`

XR8 カメラキャンバス（背景）と R3F キャンバス（前景）を重ねる、アプリのメインコンポーネント。

**Step 1: コンポーネントを作成**

```tsx
// components/ARScene.tsx
'use client'

import { useRef, useState, useCallback } from 'react'
import { Canvas, useThree, useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { FoxModel } from './FoxModel'
import { useXR8 } from '@/hooks/useXR8'
import { ImageTargetState, DEFAULT_TARGET_STATE } from '@/lib/imageTargetPipelineModule'

// R3F シーン内部: advance と camera ref を外部に公開するため bridge コンポーネントを使う
function XR8Bridge({
  onReady,
}: {
  onReady: (advance: (t: number) => void, camera: THREE.Camera) => void
}) {
  const { advance, camera } = useThree()

  // onReady を一度だけ呼ぶ
  const calledRef = useRef(false)
  useFrame(() => {
    if (!calledRef.current) {
      calledRef.current = true
      onReady(advance, camera)
    }
  })

  return null
}

export function ARScene() {
  const xrCanvasRef = useRef<HTMLCanvasElement>(null)
  const [targetState, setTargetState] = useState<ImageTargetState>(DEFAULT_TARGET_STATE)

  // R3F の advance と camera を XR8 フックに渡すための ref
  const advanceRef = useRef<((t: number) => void) | null>(null)
  const cameraRef = useRef<THREE.Camera | null>(null)

  const getAdvance = useCallback(() => advanceRef.current, [])
  const getCamera = useCallback(() => cameraRef.current, [])

  const handleBridgeReady = useCallback(
    (advance: (t: number) => void, camera: THREE.Camera) => {
      advanceRef.current = advance
      cameraRef.current = camera
    },
    [],
  )

  useXR8({
    canvasRef: xrCanvasRef,
    targetName: 'test',
    onTargetStateChange: setTargetState,
    getCameraRef: getCamera,
    getAdvanceRef: getAdvance,
  })

  return (
    <div style={{ position: 'relative', width: '100vw', height: '100vh' }}>
      {/* XR8 カメラフィード (背景) */}
      <canvas
        ref={xrCanvasRef}
        id="camerafeed"
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: '100%',
          height: '100%',
        }}
      />

      {/* R3F 3D オーバーレイ (前景) */}
      <Canvas
        frameloop="never"
        camera={{ manual: true }}
        gl={{ alpha: true, antialias: false }}
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: '100%',
          height: '100%',
          pointerEvents: 'none',
        }}
        onCreated={({ gl }) => {
          gl.setClearColor(0, 0, 0, 0)
        }}
      >
        <XR8Bridge onReady={handleBridgeReady} />
        <FoxModel targetState={targetState} />
      </Canvas>
    </div>
  )
}
```

**Step 2: 型チェック**

```bash
npx tsc --noEmit
```

Expected: エラーなし

---

## Task 11: layout.tsx の設定

**Files:**
- Modify: `app/layout.tsx`

XR8 エンジンスクリプトをロードする。Bazel サーバーのURL `https://localhost:8888/reality/app/xr/js/xr.js` を指定。

**Step 1: layout.tsx を更新**

```tsx
// app/layout.tsx
import type { Metadata } from 'next'
import Script from 'next/script'

export const metadata: Metadata = {
  title: '8thwall Image Tracking',
  description: 'Next.js + React Three Fiber + 8thwall image tracking',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="ja">
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1.0, user-scalable=no" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        {/* 8thwall engine (Bazel local server) */}
        <Script
          src="https://localhost:8888/reality/app/xr/js/xr.js"
          strategy="beforeInteractive"
        />
      </head>
      <body style={{ margin: 0, overflow: 'hidden', background: '#000' }}>
        {children}
      </body>
    </html>
  )
}
```

**Step 2: 型チェック**

```bash
npx tsc --noEmit
```

Expected: エラーなし

---

## Task 12: page.tsx の設定

**Files:**
- Modify: `app/page.tsx`

ARScene コンポーネントをマウントする。`'use client'` は ARScene 側にあるのでページは Server Component でも可。

**Step 1: page.tsx を更新**

```tsx
// app/page.tsx
import { ARScene } from '@/components/ARScene'

export default function Home() {
  return <ARScene />
}
```

**Step 2: 型チェック**

```bash
npx tsc --noEmit
```

Expected: エラーなし

---

## Task 13: ビルド確認

**Step 1: 全体ビルドを実行**

```bash
npm run build
```

Expected: エラーなし。`Route (app) /` が出力される。

**Step 2: もし Three.js の SSR エラーが出た場合**

R3F は SSR 非対応のため、dynamic import が必要になる場合がある:

```tsx
// app/page.tsx (SSRエラーが出た場合)
import dynamic from 'next/dynamic'

const ARScene = dynamic(
  () => import('@/components/ARScene').then((m) => m.ARScene),
  { ssr: false },
)

export default function Home() {
  return <ARScene />
}
```

---

## Task 14: HTTPS で開発サーバー起動 + 動作確認

**Step 1: Bazel エンジンサーバーが起動していることを確認**

```bash
# github.com/8thwall/8thwall リポジトリで別ターミナルから実行済みであること
# bazel run --platforms=//bzl:wasm32 //reality/app/xr/js:serve-xr
curl -k https://localhost:8888/reality/app/xr/js/xr.js | head -c 100
```

Expected: JavaScript コードが返ってくる

**Step 2: HTTPS で Next.js 開発サーバーを起動**

```bash
npm run dev -- --experimental-https
```

Expected: `https://localhost:3000` でサーバーが起動する

**Step 3: ブラウザで確認**

1. `https://localhost:3000` をスマートフォンまたは PC ブラウザで開く
2. カメラ権限を許可
3. `test.png` をカメラで映す
4. Fox.glb が画像の上に表示されることを確認

**Step 4: デバッグ用チェックリスト**

XR8 が認識されない場合:
```javascript
// ブラウザコンソールで確認
console.log(window.XR8)  // undefined でないこと
```

画像ターゲットが検出されない場合:
```javascript
// コンソールで確認
window.addEventListener('reality.imagefound', (e) => console.log('found:', e))
```

---

## Task 15: コミット

**Step 1: 全ファイルをステージング**

```bash
git add app/ components/ hooks/ lib/ types/ next.config.ts public/ tsconfig.json
```

**Step 2: コミット**

```bash
git commit -m "feat: implement image tracking with Next.js + R3F + 8thwall"
```

---

## 完成後の確認事項

- [ ] `https://localhost:3000` が HTTPS で動作する
- [ ] Bazel エンジン (`xr.js`) がロードされる (コンソールで `XR8` が確認できる)
- [ ] カメラが開く
- [ ] `test.png` を映したとき `reality.imagefound` イベントが発火する
- [ ] Fox.glb が画像の上に正しいスケール/位置で表示される
- [ ] 画像をフレームアウトすると Fox.glb が非表示になる
