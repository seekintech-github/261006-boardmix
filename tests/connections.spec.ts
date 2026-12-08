import { test, expect, type Page } from '@playwright/test';
import type { Board, NodeKind } from '../src/model';

const sides = ['left', 'top', 'right', 'bottom'] as const;
const kinds: NodeKind[] = ['topic', 'process', 'decision', 'note', 'text'];
const opposite = { left: 'right', right: 'left', top: 'bottom', bottom: 'top' } as const;
const node = (page: Page, id: string) => page.locator(`.react-flow__node[data-id="${id}"]`);
const handle = (page: Page, id: string, side: string) =>
  node(page, id).locator(`.react-flow__handle[data-handleid="${side}"]`);

async function board(page: Page): Promise<Board> {
  return page.evaluate(() => {
    const workspace = JSON.parse(localStorage.getItem('zhitu.workspace.v1')!);
    return workspace.boards.find((item: Board) => item.id === workspace.activeId);
  });
}

async function drag(page: Page, from: string, fromSide: string, to: string, toSide: string) {
  await node(page, from).hover();
  const start = await handle(page, from, fromSide).boundingBox();
  const end = await handle(page, to, toSide).boundingBox();
  expect(start).not.toBeNull();
  expect(end).not.toBeNull();
  await page.mouse.move(start!.x + start!.width / 2, start!.y + start!.height / 2);
  await page.mouse.down();
  await page.mouse.move(end!.x + end!.width / 2, end!.y + end!.height / 2, { steps: 20 });
  await page.mouse.up();
}

async function expectAnchors(page: Page, id: string) {
  const box = await node(page, id).boundingBox();
  expect(box).not.toBeNull();
  for (const side of sides) {
    const point = await handle(page, id, side).boundingBox();
    expect(point).not.toBeNull();
    const x = side === 'left' ? box!.x : side === 'right' ? box!.x + box!.width : box!.x + box!.width / 2;
    const y = side === 'top' ? box!.y : side === 'bottom' ? box!.y + box!.height : box!.y + box!.height / 2;
    expect(Math.abs(point!.x + point!.width / 2 - x)).toBeLessThan(1);
    expect(Math.abs(point!.y + point!.height / 2 - y)).toBeLessThan(1);
  }
}

for (const kind of kinds) {
  for (const side of sides) {
    for (const incoming of [false, true]) {
      test(`${kind}: ${side} supports ${incoming ? 'incoming' : 'outgoing'} connections`, async ({ page }) => {
        await page.goto('/');
        await expect(page.locator('.react-flow__node')).toHaveCount(13);
        const original = await board(page);
        const center = { ...original.nodes[0], id: 'center', position: { x: 400, y: 300 },
          width: 160, height: 100, style: { width: 160, height: 100 },
          data: { label: kind, kind, color: '#7765E8' } };
        const offsets = { left: [-280, 0], right: [280, 0], top: [0, -220], bottom: [0, 220] };
        const [dx, dy] = offsets[side];
        const peer = { ...center, id: 'peer', position: { x: 400 + dx, y: 300 + dy },
          data: { ...center.data, label: 'peer', kind: 'process' as const } };
        await page.getByLabel('导入画布文件').setInputFiles({
          name: 'connections.zhitu', mimeType: 'application/json',
          buffer: Buffer.from(JSON.stringify({ schemaVersion: 1,
            board: { ...original, name: 'Connections', kind: 'flow', nodes: [center, peer], edges: [] } })),
        });
        await expect(page.locator('.react-flow__node')).toHaveCount(2);
        await page.getByRole('button', { name: '收起侧栏', exact: true }).click();
        await expectAnchors(page, 'center');
        const source = incoming ? 'peer' : 'center';
        const target = incoming ? 'center' : 'peer';
        const sourceHandle = incoming ? opposite[side] : side;
        const targetHandle = incoming ? side : opposite[side];
        await drag(page, source, sourceHandle, target, targetHandle);
        await expect(page.locator('.react-flow__edge')).toHaveCount(1);
        await expect.poll(async () => (await board(page)).edges[0]).toMatchObject({
          source, target, sourceHandle, targetHandle,
        });
        // One history step per connection; saved IDs must survive reload.
        await page.keyboard.press('Control+z');
        await expect(page.locator('.react-flow__edge')).toHaveCount(0);
        await page.keyboard.press('Control+Shift+z');
        await expect(page.locator('.react-flow__edge')).toHaveCount(1);
        await expect.poll(async () => (await board(page)).edges.length).toBe(1);
        await page.reload();
        await expect(page.locator('.react-flow__edge')).toHaveCount(1);
        await expectAnchors(page, 'center');
        expect((await board(page)).edges[0]).toMatchObject({ source, target, sourceHandle, targetHandle });
      });
    }
  }
}
