import { expect, type Page, test } from '@playwright/test';

const MOCK_USER = {
    id: '00000000-0000-0000-0000-000000000001',
    email: 'eva@memento.app',
    theme: 'light',
    created_at: 1_750_000_000,
};

const MOCK_NOTIFICATION_SETTINGS = {
    push_enabled: false,
    push_configured: false,
    vapid_public_key: null,
    subscriptions_count: 0,
    calendar_url: 'https://memento.example.com/api/calendar/token123.ics',
    webcal_url: 'webcal://memento.example.com/api/calendar/token123.ics',
};

async function assertNoHorizontalOverflow(page: Page) {
    const metrics = await page.evaluate(() => {
        const doc = document.documentElement;
        const stage = document.querySelector<HTMLElement>('.views-stage');
        return {
            docScrollWidth: doc.scrollWidth,
            innerWidth: window.innerWidth,
            stageScrollWidth: stage ? stage.scrollWidth : 0,
            stageClientWidth: stage ? stage.clientWidth : 0,
        };
    });
    expect(metrics.docScrollWidth).toBeLessThanOrEqual(metrics.innerWidth);
    if (metrics.stageClientWidth > 0) {
        expect(metrics.stageScrollWidth).toBeLessThanOrEqual(metrics.stageClientWidth + 1);
    }
}

async function assertHeaderAndDockLocked(page: Page) {
    const viewport = page.viewportSize()!;
    const headerBox = await page.locator('.brand-masthead').boundingBox();
    const dockBox = await page.locator('.mobile-bottom-dock').boundingBox();
    const themeToggleBox = await page.locator('.theme-toggle').boundingBox();

    expect(headerBox).not.toBeNull();
    expect(dockBox).not.toBeNull();
    expect(themeToggleBox).not.toBeNull();
    expect(Math.abs(headerBox!.y)).toBeLessThanOrEqual(1);
    expect(themeToggleBox!.x + themeToggleBox!.width).toBeLessThanOrEqual(viewport.width);
    expect(Math.abs(dockBox!.y + dockBox!.height - viewport.height)).toBeLessThanOrEqual(2);
}

test.describe('Mobile browser layout & UX regression suite', () => {
    test('initial loading screen hides header completely and centers loader', async ({ page }) => {
        let releaseMe!: () => void;
        const meReady = new Promise<void>((resolve) => {
            releaseMe = resolve;
        });

        await page.route('**/api/auth/me', async (route) => {
            await meReady;
            await route.fulfill({
                status: 401,
                contentType: 'application/json',
                body: JSON.stringify({ detail: 'Not authenticated' }),
            });
        });

        await page.goto('/', { waitUntil: 'domcontentloaded' });
        await expect(page.locator('.bootstrap-loader')).toBeVisible();
        await expect(page.locator('.brand-masthead')).toHaveCount(0);
        await assertNoHorizontalOverflow(page);

        releaseMe();
        await expect(page.locator('.brand-masthead')).toBeVisible();
    });

    test('login screen hides duplicate brand wordmark, renders compact info modal, and uses native password input', async ({
        page,
    }) => {
        await page.route('**/api/auth/me', (route) =>
            route.fulfill({
                status: 401,
                contentType: 'application/json',
                body: JSON.stringify({ detail: 'Not authenticated' }),
            })
        );

        await page.goto('/login');
        await expect(page.locator('.info-modal-box')).toBeVisible();

        // Info modal must not contain bullet list and must fit inside mobile browser height
        await expect(page.locator('.info-perks')).toHaveCount(0);
        const infoFits = await page.locator('.info-modal-box').evaluate((el) => {
            const rect = el.getBoundingClientRect();
            return {
                fitsViewport: rect.height <= window.innerHeight,
                noInnerOverflow: el.scrollHeight <= el.clientHeight + 2,
            };
        });
        expect(infoFits.fitsViewport).toBe(true);
        expect(infoFits.noInnerOverflow).toBe(true);

        await page.locator('.info-modal-box .close-btn').click();
        await expect(page.locator('.info-modal-box')).toHaveCount(0);

        // Login poster has no duplicate MEMENTO wordmark
        await expect(page.locator('.auth-poster .auth-wordmark')).toHaveCount(0);
        await assertNoHorizontalOverflow(page);

        // Password input uses native rendering (no springy-mirror dots)
        const passwordField = page.locator('#password');
        await passwordField.fill('SuperSecret123');
        const passwordWrapper = passwordField.locator('xpath=..');
        await expect(passwordWrapper.locator('.springy-mirror')).toHaveCount(0);
        const textColor = await passwordField.evaluate((el) => getComputedStyle(el).color);
        expect(textColor).not.toBe('rgba(0, 0, 0, 0)');
    });

    test('empty states do not scroll, keep header/dock pinned, and hide duplicate create buttons', async ({
        page,
    }) => {
        await page.route('**/api/auth/me', (route) =>
            route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify(MOCK_USER),
            })
        );
        await page.route('**/api/section', (route) =>
            route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify([]),
            })
        );

        await page.goto('/');
        await expect(page.locator('.empty-box')).toBeVisible();
        await expect(page.locator('.create-section-btn')).toHaveCount(0);
        await assertNoHorizontalOverflow(page);
        await assertHeaderAndDockLocked(page);

        const scrollMetrics = await page.evaluate(() => {
            const stage = document.querySelector<HTMLElement>('.views-stage')!;
            return {
                docOverflow: document.documentElement.scrollHeight - window.innerHeight,
                stageOverflow: stage.scrollHeight - stage.clientHeight,
            };
        });
        expect(scrollMetrics.docOverflow).toBeLessThanOrEqual(1);
        expect(scrollMetrics.stageOverflow).toBeLessThanOrEqual(2);

        // Check empty Plan and Repetition too
        await page.locator('.mobile-bottom-dock a[href="/plan"]').click();
        await expect(page.locator('.empty-box')).toBeVisible();
        await assertNoHorizontalOverflow(page);
        await assertHeaderAndDockLocked(page);

        await page.locator('.mobile-bottom-dock a[href="/repetition"]').click();
        await expect(page.locator('.empty-poster')).toBeVisible();
        await assertNoHorizontalOverflow(page);
        await assertHeaderAndDockLocked(page);
    });

    test('long sections list scrolls inside main stage while header and bottom dock remain locked', async ({
        page,
    }) => {
        const manySections = Array.from({ length: 12 }, (_, idx) => ({
            id: `00000000-0000-0000-0000-0000000001${String(idx).padStart(2, '0')}`,
            name: `Раздел номер ${idx + 1}`,
            color: 'blue',
            is_hidden_from_review: false,
            cards: [],
        }));

        await page.route('**/api/auth/me', (route) =>
            route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify(MOCK_USER),
            })
        );
        await page.route('**/api/section', (route) =>
            route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify(manySections),
            })
        );

        await page.goto('/');
        await expect(page.locator('.bau-card')).toHaveCount(12);
        await expect(page.locator('.create-section-btn')).toBeVisible();
        await assertNoHorizontalOverflow(page);
        await assertHeaderAndDockLocked(page);

        // Scroll main container to bottom
        await page.evaluate(() => {
            const stage = document.querySelector<HTMLElement>('.views-stage')!;
            stage.scrollTop = stage.scrollHeight;
        });

        await assertHeaderAndDockLocked(page);
        await expect(page.locator('.bau-card').last()).toBeInViewport();
    });

    test('modal error toast renders on top of modal backdrop, and notification modal fits height + handles errors', async ({
        page,
    }) => {
        const sectionId = '00000000-0000-0000-0000-000000000201';
        let notifFailOnce = true;

        await page.route('**/api/auth/me', (route) =>
            route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify(MOCK_USER),
            })
        );
        await page.route('**/api/section', async (route) => {
            if (route.request().method() === 'POST') {
                await route.fulfill({
                    status: 500,
                    contentType: 'application/json',
                    body: JSON.stringify({ detail: 'Server boom' }),
                });
                return;
            }
            await route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify([
                    {
                        id: sectionId,
                        name: 'English',
                        color: 'blue',
                        is_hidden_from_review: false,
                        cards: [],
                    },
                ]),
            });
        });
        await page.route('**/api/notifications/settings', async (route) => {
            if (notifFailOnce) {
                notifFailOnce = false;
                await route.fulfill({
                    status: 503,
                    contentType: 'application/json',
                    body: JSON.stringify({ detail: 'Service unavailable' }),
                });
                return;
            }
            await route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify(MOCK_NOTIFICATION_SETTINGS),
            });
        });

        await page.goto('/');

        // 1. Trigger error inside open section modal -> toast must sit ABOVE modal backdrop
        await page.locator('.create-section-btn').click();
        await page.locator('#sectionName').fill('Broken Section');
        await page.locator('.dialog-actions button[type="submit"]').click();

        const toast = page.locator('.toast.error');
        await expect(toast).toBeVisible();
        const stacking = await page.evaluate(() => {
            const toastStack = document.querySelector<HTMLElement>('.toast-stack')!;
            const backdrop = document.querySelector<HTMLElement>('.modal-backdrop')!;
            const toastEl = document.querySelector<HTMLElement>('.toast.error')!;
            const rect = toastEl.getBoundingClientRect();
            const topEl = document.elementFromPoint(
                rect.left + rect.width / 2,
                rect.top + rect.height / 2
            );
            return {
                isBodyChild: toastStack.parentElement === document.body,
                toastZ: Number(getComputedStyle(toastStack).zIndex),
                backdropZ: Number(getComputedStyle(backdrop).zIndex),
                hitToast: Boolean(topEl && toastEl.contains(topEl)),
            };
        });
        expect(stacking.isBodyChild).toBe(true);
        expect(stacking.toastZ).toBeGreaterThan(stacking.backdropZ);
        expect(stacking.hitToast).toBe(true);

        await page.locator('.dialog-head .close-btn').click();

        // 2. Notification settings modal handles error state, retries, and fits mobile viewport
        await page.locator('#notificationsTrigger').click();
        await expect(page.locator('.notif-state-title')).toContainText('Не удалось загрузить');
        await page.locator('.notif-state .primary-btn').click();

        await expect(page.locator('.notif-body')).toBeVisible();
        await expect(page.locator('.notif-modal')).not.toContainText('VAPID');
        await expect(page.locator('.notif-modal')).not.toContainText('.ics');

        const notifFits = await page.locator('.notif-modal').evaluate((el) => {
            const rect = el.getBoundingClientRect();
            return {
                fitsViewport: rect.height <= window.innerHeight,
                noInnerOverflow: el.scrollHeight <= el.clientHeight + 2,
            };
        });
        expect(notifFits.fitsViewport).toBe(true);
        expect(notifFits.noInnerOverflow).toBe(true);
    });

    test('empty cards page hides header button and allows creating card with non-zero initial stage', async ({
        page,
    }) => {
        const sectionId = '00000000-0000-0000-0000-000000000301';
        let capturedCardPayload: Record<string, unknown> | null = null;

        await page.route('**/api/auth/me', (route) =>
            route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify(MOCK_USER),
            })
        );
        await page.route('**/api/section', (route) =>
            route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify([
                    {
                        id: sectionId,
                        name: 'English',
                        color: 'blue',
                        is_hidden_from_review: false,
                        cards: [],
                    },
                ]),
            })
        );
        await page.route('**/api/card', async (route) => {
            capturedCardPayload = route.request().postDataJSON() as Record<string, unknown>;
            await route.fulfill({
                status: 201,
                contentType: 'application/json',
                body: JSON.stringify({
                    id: '00000000-0000-0000-0000-000000000999',
                    section_id: sectionId,
                    name: capturedCardPayload.name,
                    text: capturedCardPayload.text,
                    created_at: Math.floor(Date.now() / 1000),
                    forget_count: 0,
                    repeat_info: capturedCardPayload.repeat_info,
                }),
            });
        });

        await page.goto('/');
        await page.locator('.bau-card').first().click();

        await expect(page.locator('.empty-box')).toBeVisible();
        await expect(page.locator('.new-card-btn')).toHaveCount(0);
        await assertNoHorizontalOverflow(page);
        await assertHeaderAndDockLocked(page);

        await page.locator('.empty-box button').click();
        await page.locator('#cardName').fill('Migrated Word');
        await page.locator('#cardText').fill('Перенесённый термин');
        await page.locator('#cardInitialLevel').click();
        await page.locator('.ios-option[data-value="5"]').click();
        await page.locator('.dialog-actions button[type="submit"]').click();

        await expect(page.locator('.b-item')).toHaveCount(1);
        await expect(page.locator('.spine-lvl')).toHaveText('V');
        await expect(page.locator('.mobile-new-card-btn')).toBeVisible();
        expect(capturedCardPayload).not.toBeNull();
        expect((capturedCardPayload!.repeat_info as { level: number }).level).toBe(5);
        expect(
            (capturedCardPayload!.repeat_info as { next_repeat_at: number }).next_repeat_at
        ).toBeGreaterThan(0);
    });

    test('backend failure displays explicit retry state instead of implicit empty screens', async ({
        page,
    }) => {
        await page.route('**/api/auth/me', (route) =>
            route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify(MOCK_USER),
            })
        );
        await page.route('**/api/section', (route) =>
            route.fulfill({
                status: 500,
                contentType: 'application/json',
                body: JSON.stringify({ detail: 'Database offline' }),
            })
        );

        await page.goto('/');
        await expect(page.locator('.state-card.is-error')).toBeVisible();
        await expect(page.locator('.empty-box')).toHaveCount(0);

        await page.locator('.mobile-bottom-dock a[href="/plan"]').click();
        await expect(page.locator('.state-card.is-error')).toBeVisible();
        await expect(page.locator('.empty-box')).toHaveCount(0);

        await page.locator('.mobile-bottom-dock a[href="/repetition"]').click();
        await expect(page.locator('.state-card.is-error')).toBeVisible();
        await expect(page.locator('.empty-poster')).toHaveCount(0);
    });

    test('repetition page locks card height and scrolls only revealed long text on mobile', async ({
        page,
    }) => {
        const longPoem = Array.from(
            { length: 28 },
            (_, idx) => `Строка ${idx + 1}: Мело, мело по всей земле во все пределы.`
        ).join('\n');

        await page.route('**/api/auth/me', (route) =>
            route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify(MOCK_USER),
            })
        );
        await page.route('**/api/section', (route) =>
            route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify([
                    {
                        id: '00000000-0000-0000-0000-000000000401',
                        name: 'Поэзия и стихи',
                        color: 'orange',
                        is_hidden_from_review: false,
                        cards: [
                            {
                                id: '00000000-0000-0000-0000-000000000402',
                                section_id: '00000000-0000-0000-0000-000000000401',
                                name: 'Б. Л. Пастернак — Зимняя ночь',
                                text: longPoem,
                                created_at: Math.floor(Date.now() / 1000) - 3600,
                                forget_count: 0,
                                repeat_info: { level: 0, next_repeat_at: 0 },
                            },
                        ],
                    },
                ]),
            })
        );

        await page.goto('/repetition');
        await expect(page.locator('.rep-poster')).toBeVisible();
        await assertNoHorizontalOverflow(page);
        await assertHeaderAndDockLocked(page);

        const beforeReveal = await page.locator('.views-stage').evaluate((el) => ({
            scrollHeight: el.scrollHeight,
            clientHeight: el.clientHeight,
        }));
        expect(beforeReveal.scrollHeight).toBeLessThanOrEqual(beforeReveal.clientHeight + 2);

        await page.locator('.rep-actions .check-btn').click();
        await expect(page.locator('.rep-a')).toBeVisible();
        await page.waitForTimeout(950);

        const afterReveal = await page.evaluate(() => {
            const stage = document.querySelector<HTMLElement>('.views-stage')!;
            const answer = document.querySelector<HTMLElement>('.rep-a')!;
            const actions = document.querySelector<HTMLElement>('.rep-actions')!;
            const dock = document.querySelector<HTMLElement>('.mobile-bottom-dock')!;
            return {
                stageScrollHeight: stage.scrollHeight,
                stageClientHeight: stage.clientHeight,
                answerScrollHeight: answer.scrollHeight,
                answerClientHeight: answer.clientHeight,
                actionsBottom: actions.getBoundingClientRect().bottom,
                dockTop: dock.getBoundingClientRect().top,
            };
        });

        expect(afterReveal.stageScrollHeight).toBeLessThanOrEqual(
            afterReveal.stageClientHeight + 2
        );
        expect(afterReveal.answerScrollHeight).toBeGreaterThan(afterReveal.answerClientHeight);
        expect(afterReveal.actionsBottom).toBeLessThanOrEqual(afterReveal.dockTop);
    });
});
