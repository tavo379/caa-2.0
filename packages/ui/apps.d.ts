export type AppId = 'web' | 'os' | 'studio' | 'lab' | 'clients'

export interface AppLink {
  id: AppId
  label: string
  description: string
  url: string
}

export declare const apps: AppLink[]
export declare function otherApps(currentId: AppId): AppLink[]
