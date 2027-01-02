import fs from 'node:fs';
import path from 'node:path';
import vue from '@vitejs/plugin-vue';
import { defineConfig, loadEnv, type Plugin } from 'vite';

interface PackageJson {
    version?: string;
}

function readPackageVersion(): string {
    try {
        const pkgPath = path.resolve(__dirname, './package.json');
        const raw = fs.readFileSync(pkgPath, 'utf-8');
        const parsed = JSON.parse(raw) as PackageJson;
        return parsed.version?.trim() || '0.0.0';
    } catch {
        return '0.0.0';
    }
}

function parseLatestChangelogHighlights(): string[] {
    try {
        const changelogPath = path.resolve(__dirname, './CHANGELOG.md');
        const raw = fs.readFileSync(changelogPath, 'utf-8');
        const lines = raw.split(/\r?\n/);

        let inLatestRelease = false;
        const highlights: string[] = [];

        for (const rawLine of lines) {
            const trimmed = rawLine.trim();

            if (trimmed.startsWith('## ')) {
                if (inLatestRelease) {
                    break;
                }
                inLatestRelease = true;
                continue;
            }

            if (!inLatestRelease) continue;
            if (!trimmed || trimmed.startsWith('### ')) continue;

            const bulletMatch = rawLine.match(/^\s*[-*]\s+(.*)$/);
            if (!bulletMatch) continue;

            const cleaned = bulletMatch[1]
                .replace(/^[0-9a-f]{7,40}:\s*/i, '')
                .replace(/`([^`]+)`/g, '$1')
                .trim();

            if (cleaned) {
                highlights.push(cleaned);
            }
        }

        return highlights;
    } catch {
        return [];
    }
}

function createVersionManifestPlugin(version: string, highlights: string[]): Plugin {
    const manifestJson = JSON.stringify(
        {
            version,
            highlights,
        },
        null,
        2
    );

    return {
        name: 'memento-version-manifest',
        configureServer(server) {
            server.middlewares.use((req, res, next) => {
                const reqUrl = req.url?.split('?')[0];
                if (reqUrl === '/version.json' || reqUrl?.endsWith('/version.json')) {
                    res.setHeader('Content-Type', 'application/json; charset=utf-8');
                    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
                    res.end(manifestJson);
                    return;
                }
                next();
            });
        },
        generateBundle() {
            this.emitFile({
                type: 'asset',
                fileName: 'version.json',
                source: manifestJson,
            });
        },
    };
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, process.cwd(), '');
    const appVersion = readPackageVersion();
    const releaseNotes = parseLatestChangelogHighlights();

    return {
        base: env.VITE_STATIC_BASE_URL || '/',
        define: {
            __APP_VERSION__: JSON.stringify(appVersion),
            __APP_RELEASE_NOTES__: JSON.stringify(releaseNotes),
        },
        resolve: {
            alias: {
                '@': path.resolve(__dirname, './src'),
                '@app': path.resolve(__dirname, './src/app'),
                '@api': path.resolve(__dirname, './src/api'),
                '@pages': path.resolve(__dirname, './src/pages'),
                '@widgets': path.resolve(__dirname, './src/widgets'),
                '@stores': path.resolve(__dirname, './src/stores'),
                '@composables': path.resolve(__dirname, './src/composables'),
                '@shared': path.resolve(__dirname, './src/shared'),
            },
        },
        plugins: [ vue(), createVersionManifestPlugin(appVersion, releaseNotes) ],
        server: {
            allowedHosts: [ 'frontend.dev.test' ],
        },
    };
});
