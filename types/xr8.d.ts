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
