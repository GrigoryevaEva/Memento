import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
    testDir: './e2e',
    fullyParallel: true,
    retries: 0,
    reporter: 'list',
    use: {
        baseURL: 'http://127.0.0.1:4173',
        trace: 'retain-on-failure',
    },
    webServer: {
        command: 'npm run dev -- --host 127.0.0.1 --port 4173 --strictPort',
        url: 'http://127.0.0.1:4173',
        reuseExistingServer: true,
        timeout: 60_000,
    },
    projects: [
        {
            name: 'iphone-se-webkit',
            use: {
                ...devices['iPhone SE'],
                viewport: { width: 375, height: 560 },
            },
        },
        {
            name: 'iphone-15-webkit',
            use: {
                ...devices['iPhone 15'],
                viewport: { width: 390, height: 664 },
            },
        },
        {
            name: 'iphone-16-pro-webkit',
            use: {
                ...devices['iPhone 15'],
                viewport: { width: 402, height: 874 },
            },
        },
        {
            name: 'pixel-7-chromium',
            use: {
                ...devices['Pixel 7'],
                viewport: { width: 412, height: 732 },
            },
        },
    ],
});
