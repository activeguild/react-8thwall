'use client'

import { useEffect, useRef, MutableRefObject } from 'react'
import { createR3fPipelineModule } from '@/lib/r3fPipelineModule'
import {
  createImageTargetPipelineModule,
  ImageTargetState,
} from '@/lib/imageTargetPipelineModule'
import * as THREE from 'three'

interface UseXR8Options {
  canvasRef: MutableRefObject<HTMLCanvasElement | null>
  targetName: string
  onTargetStateChange: (state: ImageTargetState | ((prev: ImageTargetState) => ImageTargetState)) => void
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
