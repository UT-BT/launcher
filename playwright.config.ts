import { resolve } from 'path'
import { defineConfig, devices } from '@playwright/test'
import { DESKTOP_SEEN_STORAGE_KEY } from './app/components/desktopPromo/desktopPromoStorage'
import { SEASONAL_NOTICE_STORAGE_KEY } from './app/components/pages/home/seasonalNoticeStorage'
import { RECAP_BANNER_DISMISSED_KEY, RECAP_POPUP_SEEN_KEY } from './app/components/recap/recapSeenKeys'

const port = process.env.E2E_PORT ?? '5175'
const origin = `http://127.0.0.1:${port}`
const SERVE_BUILD = process.env.E2E_SERVER === 'build'
const BUILD_DIR = resolve('dist-e2e')
const API_ENV = 'cross-env VITE_API_BASE_URL=https://api.utbt.net'
const DEV_SERVER = `${API_ENV} npm run dev:web -- --host 127.0.0.1 --port ${port}`
const BUILD_SERVER = `${API_ENV} vite build --config vite.config.web.ts --outDir "${BUILD_DIR}" --emptyOutDir --logLevel warn && vite preview --config vite.config.web.ts --outDir "${BUILD_DIR}" --host 127.0.0.1 --port ${port} --strictPort`
const BROADCAST_SPECS = /\.broadcast\.spec\.ts$/
const MOBILE_FOLDER = /[\\/]e2e[\\/]mobile[\\/]/
const MOBILE_SUITE = /[\\/]e2e[\\/]mobile[\\/].*\.spec\.ts$/
const RECAP_YEARS_SEEN = JSON.stringify([2026])
const APP_STORAGE_STATE = {
  cookies: [],
  origins: [
    {
      origin,
      localStorage: [
        { name: 'utbt:seasonPin:v1', value: 'none' },
        { name: SEASONAL_NOTICE_STORAGE_KEY, value: JSON.stringify(new Date().toISOString()) },
        { name: DESKTOP_SEEN_STORAGE_KEY, value: JSON.stringify(new Date().toISOString()) },
        { name: RECAP_POPUP_SEEN_KEY, value: RECAP_YEARS_SEEN },
        { name: RECAP_BANNER_DISMISSED_KEY, value: RECAP_YEARS_SEEN },
      ],
    },
  ],
}

export default defineConfig({
  testDir: './e2e',
  snapshotPathTemplate: '{testDir}/__screenshots__/{testFilePath}/{arg}{-projectName}{-platform}{ext}',
  fullyParallel: false,
  workers: SERVE_BUILD ? 6 : 2,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: [[process.env.CI ? 'github' : 'list'], ['./e2e/mobile/gallery-reporter.ts']],
  expect: {
    toHaveScreenshot: {
      threshold: 0.2,
      maxDiffPixelRatio: 0.001,
      animations: 'disabled',
      caret: 'hide',
      scale: 'css',
    },
  },
  use: {
    baseURL: origin,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: SERVE_BUILD ? BUILD_SERVER : DEV_SERVER,
    url: origin,
    reuseExistingServer: false,
    timeout: 120_000,
  },
  projects: [
    { name: 'desktop-chromium', testIgnore: [BROADCAST_SPECS, MOBILE_FOLDER], use: { ...devices['Desktop Chrome'], storageState: APP_STORAGE_STATE } },
    { name: 'mobile-chromium', testIgnore: [BROADCAST_SPECS, MOBILE_FOLDER], use: { ...devices['Pixel 7'], storageState: APP_STORAGE_STATE } },
    {
      name: 'mobile-suite-webkit',
      testMatch: MOBILE_SUITE,
      timeout: 60_000,
      grepInvert: /@chromium-only/,
      fullyParallel: true,
      use: { ...devices['iPhone 14'], viewport: { width: 390, height: 844 }, contextOptions: { screen: { width: 390, height: 844 } }, storageState: APP_STORAGE_STATE },
    },
    {
      name: 'mobile-suite-chromium',
      testMatch: MOBILE_SUITE,
      grepInvert: /@webkit-only/,
      fullyParallel: true,
      use: { ...devices['Pixel 7'], viewport: { width: 360, height: 780 }, contextOptions: { screen: { width: 360, height: 780 } }, storageState: APP_STORAGE_STATE },
    },
    {
      name: 'broadcast',
      testMatch: BROADCAST_SPECS,
      use: { ...devices['Desktop Chrome'], viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 },
    },
  ],
})
