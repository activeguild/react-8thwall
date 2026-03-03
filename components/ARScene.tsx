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
    targetName: 'test-target',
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
          gl.setClearColor(0x000000, 0)
        }}
      >
        <XR8Bridge onReady={handleBridgeReady} />
        <FoxModel targetState={targetState} />
      </Canvas>
    </div>
  )
}
