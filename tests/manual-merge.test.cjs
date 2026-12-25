const assert = require('node:assert/strict');
const fs = require('node:fs');
const { test } = require('node:test');
const Script = Object.getPrototypeOf(async function () {}).constructor;
const workflow = fs.readFileSync('.github/workflows/automerge.yml', 'utf8');
const sha = 'a'.repeat(40);
const base = 'b'.repeat(40);
const full = 'LesNyXiX/triosteum';
const owner = 'LesNyXiX';
const body = '<!-- codex-review-state:v1 ' + JSON.stringify({code_review:{status:'completed',commit_sha:sha,has_unresolved_findings:false}}) + ' -->';
const extract = () => new Script('github', 'context', 'core', 'process', workflow.split('          script: |\n')[1].split('\n').map(s=>s.slice(12)).join('\n'));
test('only manual trigger, with mandatory exact-head inputs; no Claude workflow', () => {
  const section = workflow.match(/^on:\n([\s\S]*?)\npermissions:/m)[1];
  assert.deepEqual([...section.matchAll(/^  (\w+):/gm)].map(x=>x[1]), ['workflow_dispatch']);
  for (const key of ['pr_number', 'head_sha']) assert.match(section,new RegExp('^      '+key+':[\\s\\S]*?required: true','m'));
  assert.ok(!fs.existsSync('.github/workflows/claude.yml'));
});
function setup(p={}) {
  const calls = [];
  const ctx = { eventName:'workflow_dispatch', actor:owner, ref:'refs/heads/main', sha:base, repo:{owner,repo:'triosteum'},
    payload:{repository:{default_branch:'main',owner:{id:132291450,login:owner}},inputs:{pr_number:'39',head_sha:sha}} };
  const env = { GITHUB_ACTOR_ID:'132291450', GITHUB_TRIGGERING_ACTOR:owner, GITHUB_RUN_ATTEMPT:'1' };
  const pr={state:'open',draft:false,author_association:'OWNER',user:{login:owner},base:{ref:'main',repo:{full_name:full}},head:{sha,repo:{full_name:full}},labels:[]};
  const run={name:'Сайт',head_sha:sha,app:{slug:'github-actions'},started_at:'2026-12-22T00:00:00Z',status:'completed',conclusion:'success'};
  const b={comments:[{body,user:{login:'chatgpt-codex-connector[bot]'}}],reviews:[],reviewComments:[]};
  const returned={merged:true};
  const ci = {id: 20, head_sha: sha, status:'completed', conclusion:'success',
    pull_requests:[{number:39, base:{ref:'main', sha:base}, head:{sha}}]};
  const job = {name:'Сайт', head_sha:sha, status:'completed', conclusion:'success'};
  p.change?.({ctx,env,pr,run,b,returned,ci,job});
  const read=(name,data)=>async args=>{calls.push([name,args]);return {data}};
  const revisions = [...(p.branchRevisions || [])];
  let reads = 0;
  const rest={
    repos:{getBranch:async args => read('branch',{commit:{sha:revisions.shift() || base}})(args)},
    pulls:{get:async args => { if (reads++) p.changeLate?.(pr); return read('pr',pr)(args); },listReviewComments:async()=>b.reviewComments,listReviews:async()=>b.reviews,merge:read('merge',returned)},
    checks:{listForRef:async()=>({data:{check_runs:[run]}})},
    issues:{listComments:async()=>b.comments,createComment:read('comment',{})},actions:{
      createWorkflowDispatch:read('deploy',{}),
      listWorkflowRuns:read('ci',{workflow_runs:[ci]}),
      listJobsForWorkflowRun:async()=>[job],
    }
  };
  const core={info(){},warning(){},setFailed(message){calls.push(['blocked',message])}};
  return {calls, run:()=>extract()({rest,paginate:(fn,args)=>fn(args)},ctx,core,{env})};
}
test('owner can confirm self-authored PR; merge is pinned and Pages follows only confirmed merge', async()=>{
  const f=setup();await f.run();
  const writes=f.calls.filter(c=>['merge','comment','deploy'].includes(c[0]));
  assert.deepEqual(writes.map(x=>x[0]),['merge','comment','deploy']);
  assert.deepEqual(writes[0][1],{owner,repo:'triosteum',pull_number:39,sha,merge_method:'squash'});
});
for (const [name,change] of Object.entries({
  'non-manual event':({ctx})=>{ctx.eventName='workflow_run'},
  'not owner':({env})=>{env.GITHUB_ACTOR_ID='10'},
  'other triggering actor':({env})=>{env.GITHUB_TRIGGERING_ACTOR='other'},
  'rerun':({env})=>{env.GITHUB_RUN_ATTEMPT='2'},
  'not default branch':({ctx})=>{ctx.ref='refs/heads/test'},
  'old workflow commit':({ctx})=>{ctx.sha='d'.repeat(40)},
  'abbreviated head':({ctx})=>{ctx.payload.inputs.head_sha='aaaaaaa'},
  'wrong PR number':({ctx})=>{ctx.payload.inputs.pr_number='39x'},
  'head changed':({pr})=>{pr.head.sha='c'.repeat(40)},
  'already merged/closed':({pr})=>{pr.state='closed'},
  'draft':({pr})=>{pr.draft=true},
  'blocked label':({pr})=>{pr.labels=[{name:'не сливать'}]},
  'wrong branch target':({pr})=>{pr.base.ref='codex/quality-workflow'},
  'foreign repo':({pr})=>{pr.head.repo.full_name='other/triosteum'},
  'old CI':({run})=>{run.head_sha='c'.repeat(40)},
  'failed CI':({run})=>{run.conclusion='failure'},
  'other app check':({run})=>{run.app.slug='other'},
  'canonical CI not successful':({ci})=>{ci.conclusion='failure'},
  'canonical run belongs to another PR':({ci})=>{ci.pull_requests[0].number=40},
  'canonical run tested another base':({ci})=>{ci.pull_requests[0].base.ref='staging'},
  'canonical site job absent':({job})=>{job.name='Другой тест'},
  'Codex summary has unknown finding state':({b})=>{b.comments[0].body=body.replace('false','null')},
  'no Codex':({b})=>{b.comments=[]},
  'unresolved current Codex finding':({b})=>{
    b.comments[0].body=body.replace('false','true');b.reviewComments=[{id:1,user:{login:'chatgpt-codex-connector[bot]'},original_commit_id:sha}];
  },
  'human requested changes':({b})=>{b.reviews=[{state:'CHANGES_REQUESTED',user:{login:'colleague'}}]},
})) test('blocks '+name,async()=>{const f=setup({change});await f.run();assert.ok(!f.calls.some(c=>['merge','comment','deploy'].includes(c[0])));assert.ok(f.calls.some(c=>c[0]==='blocked'));});
test('failed merge cannot post success or publish',async()=>{
 const f=setup({change:({returned})=>{returned.merged=false;returned.message='Branch protected'}});await f.run();
 assert.ok(f.calls.some(c=>c[0]==='merge'));assert.ok(!f.calls.some(c=>['comment','deploy'].includes(c[0])));
});

test('unresolved Codex summary cannot be cleared with no inline results', async () => {
  const f = setup({change: ({b}) => { b.comments[0].body = body.replace('false','true'); }});
  await f.run();
  assert.ok(f.calls.some(([op]) => op === 'blocked'));
  assert.ok(!f.calls.some(([op]) => op === 'merge'));
});
test('base update during checks requires a new owner dispatch', async () => {
  const f = setup({branchRevisions:[base, 'd'.repeat(40)]});
  await f.run();
  assert.ok(f.calls.some(([op]) => op === 'blocked'));
  assert.ok(!f.calls.some(([op]) => op === 'merge'));
});
test('required site CI also runs the merge-policy suite', () => {
  const ci = fs.readFileSync('.github/workflows/tests.yml', 'utf8');
  assert.match(ci, /^\s+run: node --test tests\/manual-merge\.test\.cjs\s*$/m);
});

test('veto added during review checks is respected', async () => {
  const f = setup({changeLate: pr => { pr.labels = [{name:'не сливать'}]; }});
  await f.run();
  assert.ok(f.calls.some(([op]) => op === 'blocked'));
  assert.ok(!f.calls.some(([op]) => op === 'merge'));
});

for (const [name, change] of Object.entries({
  'base advanced before dispatch': ({ci}) => { ci.pull_requests[0].base.sha = 'd'.repeat(40); },
  'CI did not report base SHA': ({ci}) => { delete ci.pull_requests[0].base.sha; },
})) test('blocks when ' + name, async () => {
  const f = setup({change});
  await f.run();
  assert.ok(f.calls.some(([op]) => op === 'blocked'));
  assert.ok(!f.calls.some(([op]) => ['merge', 'comment', 'deploy'].includes(op)));
});
