import {defineConfig} from '@playwright/test';
export default defineConfig({testDir:'tests',testMatch:'**/*.spec.js',use:{baseURL:'http://127.0.0.1:4173',headless:true,launchOptions:{executablePath:process.env.CHROME_BIN||undefined}},webServer:{command:'npm run preview',url:'http://127.0.0.1:4173',reuseExistingServer:false},workers:1});
