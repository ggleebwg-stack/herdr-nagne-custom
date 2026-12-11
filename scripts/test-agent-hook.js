// node scripts/test-agent-hook.js [path to hook] — starts its own core and keeps all writes
// in a temporary home. Keep the socket path short enough for macOS.
const { spawnSync, spawn, execFileSync } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
const hook = process.argv[2] || path.join(__dirname, '..', 'nagne-agent-hook');
const tmp = fs.mkdtempSync(path.join(process.platform === 'darwin' ? '/tmp' : os.tmpdir(), 'hn-'));
const ENV = { ...process.env };
for (const name of Object.keys(ENV)) if (/^HC_/i.test(name)) delete ENV[name];
Object.assign(ENV, {
  HOME: tmp, USERPROFILE: tmp, APPDATA: path.join(tmp, 'roaming'), LOCALAPPDATA: path.join(tmp, 'local'),
  HC_SESSION: 'test' + require('crypto').randomBytes(4).toString('hex'), CLAUDE_CODE_ENTRYPOINT: 'cli',
});
for (const key of ['CONFIG_HOME', 'DATA_HOME', 'STATE_HOME', 'CACHE_HOME', 'RUNTIME_DIR']) {
  ENV['XDG_' + key] = path.join(tmp, key);
  fs.mkdirSync(ENV['XDG_' + key], { mode: 0o700 });
}
const server = (action) => execFileSync('hc', ['server', action, '--json'], { env: ENV, encoding: 'utf8', timeout: 15000 });
let started = false;
process.once('exit', () => {
  try { if (started) server('stop'); }
  finally { fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 3 }); }
});
server('start');
started = true;
const core = JSON.parse(server('status')).core.id;
if (!/^[0-9a-f]{8,64}$/.test(core)) throw Error('Missing test core id');
const T = 'tzz9';
ENV.HC_TERMINAL_ID = T;
const file = path.join(tmp, '.config/herdr-nagne/agents', core, `${T}.jsonl`);
const base = { session_id: 's', transcript_path: 'C:/Users/x/.claude/projects/p/s.jsonl', cwd: 'C:/x' };
const send = (d, env = {}) => spawnSync(process.execPath, [hook], {
  input: typeof d === 'string' ? d : JSON.stringify({ ...base, ...d }),
  env: { ...ENV, ...env }, encoding: 'utf8',
});
const text = () => { try { return fs.readFileSync(file, 'utf8'); } catch { return ''; } };
const rows = () => text().trim().split('\n').filter(Boolean).map((l) => JSON.parse(l));
let fail = 0;
const ok = (name, cond, extra = '') => { if (!cond) fail++; console.log(`${cond ? 'ok  ' : 'FAIL'} ${name} ${extra}`); };

let r = send({ hook_event_name: 'SubagentStart', agent_id: 'a1', agent_type: 'Explore' });
ok('prints nothing, exit 0', r.status === 0 && !r.stdout && !r.stderr, JSON.stringify([r.status, r.stdout, r.stderr]));
ok('sub+ line', rows().length === 1 && rows()[0].e === 'sub+' && rows()[0].type === 'Explore');
send({ hook_event_name: 'SubagentStart', agent_id: 'a2', agent_type: 'general-purpose' });
send({ hook_event_name: 'SubagentStop', agent_id: 'a1', agent_type: 'Explore' });
send({ hook_event_name: 'SubagentStop', agent_id: 'zz', agent_type: '' });
ok('sub- written, empty type ignored', rows().length === 3 && rows()[2].e === 'sub-');

send({ hook_event_name: 'PermissionRequest', tool_name: 'Bash', tool_input: { command: 'TOKEN=abc123 API_KEY=zzz /usr/bin/curl -H "Authorization: Bearer sk-secret" https://x.test/?k=1' } });
let a = rows().at(-1);
ok('permission keeps the program only', a.why === 'permission' && a.what === 'Bash: curl' && !/secret|abc123|zzz|x\.test/.test(JSON.stringify(a)), a.what);
send({ hook_event_name: 'PermissionRequest', tool_name: 'Bash', tool_input: { command: '"C:\\Program Files\\x y\\tool.exe" --pw hunter2' } });
ok('odd program name: tool only', rows().at(-1).what === 'Bash', rows().at(-1).what);
send({ hook_event_name: 'PermissionRequest', tool_name: 'Edit', tool_input: { file_path: 'C:\\secret\\dir\\config.json', new_string: 'password=1' } });
ok('file shown by base name', rows().at(-1).what === 'Edit: config.json', rows().at(-1).what);
send({ hook_event_name: 'PermissionRequest', tool_name: 'Edit', tool_input: { file_path: '/secret/dir/settings.json' } });
ok('POSIX file shown by base name', rows().at(-1).what === 'Edit: settings.json', rows().at(-1).what);
send({ hook_event_name: 'PermissionRequest', tool_name: 'WebFetch', tool_input: { url: 'https://user:pw@example.com/a?token=1' } });
ok('url keeps the host only', rows().at(-1).what === 'WebFetch: example.com', rows().at(-1).what);
send({ hook_event_name: 'PreToolUse', tool_name: 'AskUserQuestion', tool_input: { questions: [{ question: 'Which DB holds the secret plan?', header: 'Database' }] } });
ok('question keeps the header only', rows().at(-1).why === 'question' && rows().at(-1).what === 'Database', rows().at(-1).what);
send({ hook_event_name: 'PreToolUse', tool_name: 'ExitPlanMode', tool_input: { plan: 'secret plan' } });
ok('plan, no text', rows().at(-1).why === 'plan' && rows().at(-1).what === '');
send({ hook_event_name: 'Elicitation', mcp_server_name: 'my-server', message: 'Enter your password' });
ok('form names the server only', rows().at(-1).why === 'form' && rows().at(-1).what === 'my-server');
const n = rows().length;
send({ hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_input: { command: 'ls' } });
ok('other PreToolUse ignored', rows().length === n);

send({ hook_event_name: 'Stop', background_tasks: [{ id: 'a2', type: 'subagent', agent_type: 'general-purpose', description: 'Research things', status: 'running' }, { id: 'sh1', type: 'shell', command: 'x' }] });
let s = rows();
ok('Stop rewrites to one snap, start time kept', s.length === 1 && s[0].e === 'snap' && s[0].subs.length === 1 && s[0].subs[0].id === 'a2' && s[0].subs[0].desc === 'Research things' && s[0].subs[0].at <= s[0].at, JSON.stringify(s));
send({ hook_event_name: 'Stop' });
ok('Stop without background_tasks changes nothing', rows().length === 1);
send({ hook_event_name: 'Stop', background_tasks: [] });
ok('Stop with none empties the file', text() === '');
send({ hook_event_name: 'SubagentStart', agent_id: 'a3', agent_type: 'Plan' });
send({ hook_event_name: 'SessionStart', source: 'compact' });
ok('compact keeps', text().includes('a3'));
send({ hook_event_name: 'SessionStart', source: 'resume' });
ok('resume resets', text() === '');

for (let i = 0; i < 205; i++) fs.appendFileSync(file, JSON.stringify({ e: 'sub+', id: 'k' + (i % 3), type: 'Explore', at: i }) + '\n');
send({ hook_event_name: 'SubagentStop', agent_id: 'k0', agent_type: 'Explore' });
s = rows();
ok('long file folded: starts stay starts', s.length === 4 && s.slice(0, 3).every((x) => x.e === 'sub+') && s[3].e === 'sub-', `${s.length} lines`);
ok('no tmp left', !fs.readdirSync(path.dirname(file)).some((f) => f.endsWith('.tmp')));

// A stop written just before its own start does not bring the row back; a later restart does.
fs.writeFileSync(file, [
  { e: 'sub-', id: 'r1', at: 1000 }, { e: 'sub+', id: 'r1', type: 'Explore', at: 1200 },
  { e: 'sub+', id: 'r2', type: 'Plan', at: 1300 },
  { e: 'sub-', id: 'r3', at: 1000 }, { e: 'sub+', id: 'r3', type: 'Plan', at: 60000 },
].map((x) => JSON.stringify(x) + '\n').join(''));
for (let i = 0; i < 200; i++) fs.appendFileSync(file, '\n');
send({ hook_event_name: 'SubagentStop', agent_id: 'none', agent_type: 'Explore' });
ok('reordered stop/start folded away, restart kept', rows().filter((x) => x.e === 'sub+').map((x) => x.id).join() === 'r2,r3', JSON.stringify(rows()));

// A turn-end list written after the stop of one it names does not bring that one back; one
// that was started again after its stop stays.
fs.writeFileSync(file, '');
send({ hook_event_name: 'SubagentStart', agent_id: 'b1', agent_type: 'Explore' });
send({ hook_event_name: 'SubagentStop', agent_id: 'b1', agent_type: 'Explore' });
send({ hook_event_name: 'SubagentStart', agent_id: 'b2', agent_type: 'Plan' });
send({ hook_event_name: 'SubagentStop', agent_id: 'b2', agent_type: 'Plan' });
fs.appendFileSync(file, JSON.stringify({ e: 'sub+', id: 'b2', type: 'Plan', at: Date.now() + 60000 }) + '\n');
const bg = (id) => ({ id, type: 'subagent', agent_type: 'Explore', description: 'x', status: 'running' });
send({ hook_event_name: 'Stop', background_tasks: [bg('b1'), bg('b2'), bg('b3'), bg('../b4')] });
ok('late turn-end list: stopped one stays gone', rows().length === 1 && rows()[0].subs.map((x) => x.id).join() === 'b2,b3', JSON.stringify(rows()));

// A long file keeps what Claude listed as a list and the rest as starts.
fs.writeFileSync(file, JSON.stringify({ e: 'snap', subs: [{ id: 'c1', type: 'Explore', desc: 'd', at: 1 }], at: 2 }) + '\n' + JSON.stringify({ e: 'sub+', id: 'c2', type: 'Plan', at: 3 }) + '\n' + '\n'.repeat(200));
send({ hook_event_name: 'PreToolUse', tool_name: 'ExitPlanMode', tool_input: {} });
s = rows();
ok('long file: listed stay listed', s.length === 3 && s[0].e === 'snap' && s[0].subs.length === 1 && s[0].subs[0].sure === undefined && s[1].e === 'sub+' && s[1].id === 'c2' && s[2].e === 'ask', JSON.stringify(s));

// Lines that are JSON but not the hook's own shapes are skipped, not fatal.
fs.writeFileSync(file, ['null', '7', '{"e":"snap","subs":{}}', '{"e":"snap","subs":[null,{"id":5},{"id":"m1","type":"Plan","at":1}]}', '{"e":"sub+"}', '{"e":"sub-","id":{}}'].join('\n') + '\n' + '\n'.repeat(200));
r = send({ hook_event_name: 'SubagentStart', agent_id: 'm2', agent_type: 'Explore' });
s = rows();
ok('odd lines skipped', r.status === 0 && s.length === 2 && s[0].subs.length === 1 && s[0].subs[0].id === 'm1' && s[1].id === 'm2', JSON.stringify(s));

// A lock that stays taken: the line is still added, nothing is rewritten, the lock is left alone.
fs.writeFileSync(file, JSON.stringify({ e: 'sub+', id: 'l1', type: 'Explore', at: 1 }) + '\n');
fs.mkdirSync(file + '.lock');
const keep = setInterval(() => { try { fs.utimesSync(file + '.lock', new Date(), new Date()); } catch {} }, 500);
const held = (d) => new Promise((done) => {
  const c = spawn(process.execPath, [hook], { env: ENV, stdio: ['pipe', 'ignore', 'ignore'] });
  c.stdin.end(JSON.stringify({ ...base, ...d }));
  c.on('exit', done);
});
Promise.all([held({ hook_event_name: 'SubagentStart', agent_id: 'l2', agent_type: 'Plan' }), held({ hook_event_name: 'Stop', background_tasks: [] })]).then(() => {
  clearInterval(keep);
  ok('held lock: line added, no rewrite, lock left', rows().length === 2 && rows()[1].id === 'l2' && fs.existsSync(file + '.lock'), JSON.stringify(rows()));
  fs.rmdirSync(file + '.lock');
  rest();
});

function rest() {
fs.writeFileSync(file, '');
send({ hook_event_name: 'SubagentStart', agent_id: 'a1', agent_type: 'Explore' }, { HC_TERMINAL_ID: '' });
ok('no terminal: nothing', text() === '');
send({ hook_event_name: 'SubagentStart', agent_id: 'a1', agent_type: 'Explore' }, { HC_TERMINAL_ID: '../x' });
ok('bad terminal: nothing', text() === '');
send({ hook_event_name: 'SubagentStart', agent_id: 'a1', agent_type: 'Explore', transcript_path: 'C:/Users/x/.grok/s.jsonl' });
ok('grok transcript: nothing', text() === '');
send({ hook_event_name: 'SubagentStart', agent_id: '../../x', agent_type: 'Explore' });
ok('bad agent id: nothing', text() === '');
send({ hook_event_name: 'SubagentStart', agent_id: 'a1', agent_type: 'Explore' }, { CLAUDE_CODE_ENTRYPOINT: 'sdk-cli' });
send({ hook_event_name: 'SessionEnd' }, { CLAUDE_CODE_ENTRYPOINT: 'sdk-cli' });
ok('nested claude -p: nothing', text() === '');
r = send('not json');
ok('bad json: exit 0 silent', r.status === 0 && !r.stdout && !r.stderr && text() === '');

// Parallel writers lose nothing.
const N = 12;
let left = N;
for (let i = 0; i < N; i++) {
  const c = spawn(process.execPath, [hook], { env: ENV, stdio: ['pipe', 'ignore', 'ignore'] });
  c.stdin.end(JSON.stringify({ ...base, hook_event_name: 'SubagentStart', agent_id: 'p' + i, agent_type: 'Explore' }));
  c.on('exit', () => {
    if (--left) return;
    ok(`${N} parallel starts all written`, rows().length === N, `${rows().length} lines`);
    ok('no lock left', !fs.readdirSync(path.dirname(file)).some((f) => f.endsWith('.lock')));
    fs.unlinkSync(file);
    console.log(fail ? `${fail} FAILED` : 'all passed');
    process.exit(fail ? 1 : 0);
  });
}
}
