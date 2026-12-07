import { useDeviceEnvironment } from '@/app/device/useDeviceEnvironment'
import type { StoryLayout } from './storyTypes'

export function useStoryLayout(): StoryLayout {
    return useDeviceEnvironment(environment => environment.orientation)
}
