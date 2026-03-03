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
