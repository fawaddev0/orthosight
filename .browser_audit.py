import asyncio
import json
import sys
from pathlib import Path

import requests
import websockets

BASE = 'http://127.0.0.1:5174/'
PAGES = requests.get('http://127.0.0.1:9222/json/list', timeout=5).json()
PAGE = next(p for p in PAGES if p.get('type') == 'page' and p.get('url', '').startswith('http://127.0.0.1:5174'))
DATA = {}
for path in sorted(Path('data').glob('layer[1-4].json')):
    DATA.update(json.loads(path.read_text())['nodes'])

PATHS = [
    ('urgent', [('100', 'flag:0')]),
    ('neck', [('100', 'none'), ('200', '1')]),
    ('origin-indeterminate', [('100', 'none'), ('200', '2'), ('210', '2'), ('220', '2')]),
    ('full-tear', [('100', 'none'), ('200', '2'), ('210', '2'), ('220', '1'), ('2000', '1'), ('2100', '1'), ('2430', '0'), ('3000', '1'), ('3100', '2'), ('3300', '1'), ('4400', '1')]),
    ('frozen-home', [('100', 'none'), ('200', '2'), ('210', '2'), ('220', '1'), ('2000', '2'), ('2200', '2'), ('2300', '1'), ('2410', '0'), ('3000', '2'), ('3200', '1'), ('4100', '1'), ('4110', '1')]),
    ('frozen-specialist', [('100', 'none'), ('200', '2'), ('210', '2'), ('220', '1'), ('2000', '2'), ('2200', '2'), ('2300', '1'), ('2410', '0'), ('3000', '2'), ('3200', '1'), ('4100', '5')]),
    ('partial-tendon-home', [('100', 'none'), ('200', '2'), ('210', '2'), ('220', '1'), ('2000', '2'), ('2200', '1'), ('2300', '2'), ('2420', '0'), ('3000', '1'), ('3100', '2'), ('3300', '2'), ('3310', '2'), ('3400', '1'), ('4200', '1'), ('4210', '1')]),
    ('impingement-specialist', [('100', 'none'), ('200', '2'), ('210', '2'), ('220', '1'), ('2000', '2'), ('2200', '3'), ('2300', '2'), ('2420', '6'), ('3000', '1'), ('3100', '2'), ('3300', '2'), ('3310', '2'), ('3400', '2'), ('4200', '1'), ('4210', '2')]),
    ('ac-joint-home', [('100', 'none'), ('200', '2'), ('210', '2'), ('220', '1'), ('2000', '1'), ('2100', '2'), ('2430', '0'), ('3000', '1'), ('3100', '2'), ('3300', '2'), ('3310', '2'), ('3400', '3'), ('3500', '1'), ('4200', '1'), ('4210', '1')]),
    ('general-home', [('100', 'none'), ('200', '2'), ('210', '2'), ('220', '1'), ('2000', '2'), ('2200', '1'), ('2300', '2'), ('2420', '0'), ('3000', '1'), ('3100', '2'), ('3300', '2'), ('3310', '2'), ('3400', '3'), ('3500', '2'), ('3510', '2'), ('3520', '2'), ('3530', '2'), ('4300', '1')]),
]

class Browser:
    def __init__(self, ws):
        self.ws = ws
        self.seq = 0
        self.network = []
        self.console = []

    async def call(self, method, params=None):
        self.seq += 1
        seq = self.seq
        await self.ws.send(json.dumps({'id': seq, 'method': method, 'params': params or {}}))
        while True:
            message = json.loads(await self.ws.recv())
            if message.get('id') == seq:
                if 'error' in message:
                    raise RuntimeError(f'{method}: {message["error"]}')
                return message.get('result', {})
            if message.get('method') == 'Network.responseReceived':
                response = message['params']['response']
                if '/api/' in response['url']:
                    self.network.append({'url': response['url'], 'status': response['status']})
            elif message.get('method') == 'Runtime.consoleAPICalled':
                if message['params']['type'] in ('error', 'warning'):
                    self.console.append(message['params']['type'])

    async def js(self, expression):
        result = await self.call('Runtime.evaluate', {'expression': expression, 'returnByValue': True})
        return result['result'].get('value')

    async def click(self, expr):
        await self.js(f'(() => {{ const e = {expr}; if (!e) return false; e.scrollIntoView({{behavior: "instant", block: "center"}}); return true; }})()')
        await asyncio.sleep(0.08)
        rect = await self.js(f'(() => {{ const e = {expr}; if (!e) return null; const r=e.getBoundingClientRect(); return {{x:r.x+r.width/2,y:r.y+r.height/2,disabled:e.disabled}}; }})()')
        for _ in range(30):
            if rect and not rect['disabled']:
                break
            await asyncio.sleep(0.1)
            rect = await self.js(f'(() => {{ const e = {expr}; if (!e) return null; const r=e.getBoundingClientRect(); return {{x:r.x+r.width/2,y:r.y+r.height/2,disabled:e.disabled}}; }})()')
        if not rect or rect['disabled']:
            raise RuntimeError(f'Cannot click {expr}: {rect}')
        for kind in ('mousePressed', 'mouseReleased'):
            await self.call('Input.dispatchMouseEvent', {'type': kind, 'x': rect['x'], 'y': rect['y'], 'button': 'left', 'clickCount': 1})
        await asyncio.sleep(0.08)

    async def wait_heading(self, target=None, *, result=False, timeout=20):
        for _ in range(int(timeout * 10)):
            state = await self.js('({heading:document.querySelector("h1")?.innerText,result:!!document.querySelector(".result-view"),error:document.querySelector(".error-state")?.innerText})')
            if state.get('error'):
                raise RuntimeError(state['error'])
            if result and state.get('result'):
                return state
            if target and state.get('heading') == target:
                return state
            await asyncio.sleep(0.1)
        raise TimeoutError(f'heading {target}, result={result}; last={state}')

    async def run_path(self, name, steps):
        self.network.clear()
        self.console.clear()
        await self.call('Page.navigate', {'url': BASE})
        await self.wait_heading('Do any of these warning signs apply to you?')
        taken = []
        for index, (node_id, answer) in enumerate(steps):
            node = DATA[node_id]
            heading = ('Do any of these warning signs apply to you?' if node['type'] == 'screening' else node.get('questionText') if node['type'] == 'question' else node['title'])
            await self.wait_heading(heading)
            if node['type'] == 'screening':
                if answer == 'none':
                    await self.click('document.querySelector(".none-option")')
                    label = 'None of these apply'
                else:
                    choice = int(answer.split(':')[1])
                    await self.click(f'document.querySelectorAll(".red-flag-option")[{choice}]')
                    label = node['redFlags'][choice]['text']
                await self.click('document.querySelector(".continue-button")')
            elif node['type'] == 'question':
                choice = int(answer) - 1
                label = node['options'][choice]['label']
                await self.click(f'document.querySelectorAll(".answer-button")[{choice}]')
            elif node['type'] == 'questionnaire_eval':
                score = int(answer)
                count = 16 if node_id.startswith('2') else 11
                for item in range(count):
                    await self.click(f'document.querySelectorAll(".questionnaire-list fieldset")[{item}].querySelectorAll("button")[{score}]' if count == 16 else f'document.querySelectorAll(".questionnaire-list fieldset")[{item}].querySelectorAll("button")[{score-1}]')
                label = f'{count} questionnaire items rated {score}'
                await self.click('document.querySelector(".continue-button")')
            else:
                raise RuntimeError(f'Unexpected node {node_id}')
            taken.append({'node': node_id, 'answer': label})
            if index + 1 < len(steps):
                next_node = DATA[steps[index + 1][0]]
                next_heading = ('Do any of these warning signs apply to you?' if next_node['type'] == 'screening' else next_node.get('questionText') if next_node['type'] == 'question' else next_node['title'])
                await self.wait_heading(next_heading)
        await self.wait_heading(result=True, timeout=30)
        for _ in range(1800):
            if await self.js('!document.querySelector(".exercise-plan .plan-message")?.innerText?.includes("Finding evidence-based workouts")'):
                break
            await asyncio.sleep(0.1)
        result = await self.js('(() => { const v=document.querySelector(".result-view"); const p=v?.querySelector(".exercise-plan"); return {diagnosis:v?.querySelector("h1")?.innerText,primaryDiagnosis:v?.querySelector(".result-copy")?.innerText,planMessage:p?.querySelector(".plan-message")?.innerText ?? null,exercises:[...(p?.querySelectorAll(".exercise-item") ?? [])].map(e=>({name:e.querySelector("h3")?.innerText,dose:e.querySelector(".exercise-dose")?.innerText ?? null,source:e.querySelector(".exercise-source")?.innerText,quote:e.querySelector("blockquote")?.innerText}))}; })()')
        result.update({'name': name, 'path': taken, 'network': self.network.copy(), 'consoleErrors': self.console.copy()})
        return result

async def main():
    async with websockets.connect(PAGE['webSocketDebuggerUrl'], max_size=8_000_000) as ws:
        browser = Browser(ws)
        await browser.call('Network.enable')
        await browser.call('Runtime.enable')
        selected = set(sys.argv[1:])
        for name, steps in PATHS:
            if selected and name not in selected:
                continue
            try:
                result = await browser.run_path(name, steps)
            except Exception as exc:
                result = {'name': name, 'error': str(exc), 'network': browser.network.copy(), 'consoleErrors': browser.console.copy()}
            print(json.dumps(result, ensure_ascii=False), flush=True)

asyncio.run(main())
