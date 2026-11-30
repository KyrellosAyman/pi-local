"""Exercise a moved completed checkpoint through the Tk and pinned RPC clients."""
from argparse import ArgumentParser
from hashlib import sha256
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import tempfile
import threading
import time

from verify_job_recovery import MODEL, backend, create_gui, destroy_gui, entries, wait_for


OBJECTIVE = 'Create both fixture deliverables and verify the first with a workspace checkpoint.'
FIRST = {'path': 'first.txt', 'content': 'complete first stage\n'}
SECOND = {'path': 'second.txt', 'content': 'complete second stage\n'}
MANIFEST = {'path': 'stage.json', 'content': json.dumps({
    'finished_files': [{'path': FIRST['path'], 'sha256': sha256(FIRST['content'].encode()).hexdigest()}],
})}
CHECKPOINT_STEP = {'id': 'first', 'title': 'Verify the first deliverable', 'skillQuery': 'general-task',
                   'checkpoint': MANIFEST['path']}
FINAL_STEP = {'id': 'second', 'title': 'Verify the second deliverable', 'skillQuery': 'general-task'}


def plan(first, second):
    return {'steps': [{**CHECKPOINT_STEP, 'status': first}, {**FINAL_STEP, 'status': second}]}


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('--original-stall', action='store_true')
    parser.add_argument('--leave-held', action='store_true')
    args = parser.parse_args()
    change = plan('completed', 'in_progress')
    attempted = {**change, 'reason': 'Read back the prior checkpoint before starting the second stage.'}
    script = [
        ('prepare_prompt', {'brief': OBJECTIVE, 'checks': ['Check both saved files.']}),
        ('update_plan', plan('in_progress', 'pending')),
        ('review_initial_plan', {}),
        ('find_skills', {'query': 'general-task'}),
        ('use_skill', {'name': 'general-task', 'reason': 'Create and verify the two fixture files.'}),
        ('write', FIRST),
        ('write', MANIFEST),
        ('update_plan', change),
        ('run_script', {'path': 'move.py'}),
        ('update_plan', attempted),
        ('write', {'path': 'blocked.txt', 'content': 'This must never be written.'}),
    ]
    if not args.leave_held:
        script.extend([
            ('update_plan', plan('in_progress', 'pending')),
            ('write', MANIFEST),
            ('update_plan', change),
            ('write', SECOND),
            ('update_plan', plan('completed', 'completed')),
        ])
    count = 0

    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *_):
            pass

        def do_POST(self):
            nonlocal count
            json.loads(self.rfile.read(int(self.headers['Content-Length'])))
            assert self.headers['Authorization'] == 'Bearer local-recovery-fixture'
            index = count
            count += 1
            if index < len(script):
                name, arguments = script[index]
                data = {'role': 'assistant', 'tool_calls': [
                    {'index': 0, 'id': f'checkpoint-{index}', 'type': 'function',
                     'function': {'name': name, 'arguments': json.dumps(arguments)}}]}
                reason = 'tool_calls'
            else:
                data = {'role': 'assistant', 'content': 'The scripted check ended.'}
                reason = 'stop'
            base = {'id': 'checkpoint-reopen', 'object': 'chat.completion.chunk',
                    'created': int(time.time()), 'model': MODEL}
            self.send_response(200)
            self.send_header('Content-Type', 'text/event-stream')
            self.end_headers()
            for payload in (
                {'choices': [{'index': 0, 'delta': data, 'finish_reason': None}]},
                {'choices': [{'index': 0, 'delta': {}, 'finish_reason': reason}]},
                {'choices': [], 'usage': {'prompt_tokens': 1000, 'completion_tokens': 18, 'total_tokens': 1018}},
            ):
                self.wfile.write(('data: ' + json.dumps({**base, **payload}) + '\n\n').encode())
            self.wfile.write(b'data: [DONE]\n\n')

    server = ThreadingHTTPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    prepare = backend.prepare

    def mock_prepare(state, key, **options):
        env = prepare(state, key, **options)
        backend.profile(state, f'http://127.0.0.1:{server.server_address[1]}/v1', preserve_settings=True)
        return env

    backend.prepare = mock_prepare
    backend.hermes_active = lambda: False
    try:
        with tempfile.TemporaryDirectory(prefix='pi-stage-reopen-') as tmp:
            workspace, state = Path(tmp) / 'workspace', Path(tmp) / 'state'
            workspace.mkdir()
            state.mkdir()
            (workspace / 'move.py').write_text(
                'from pathlib import Path\nPath("stage.json").rename("relocated.json")\n', encoding='utf-8')
            root, ui = create_gui(workspace, state)
            try:
                root.deiconify()
                ui.prompt.insert('1.0', OBJECTIVE)
                ui.send_button.invoke()
                wait_for(root, lambda: ui.jobs.current() is not None)
                job = ui.jobs.current()
                wait_for(root, lambda: ui.status.get() in ('Finished', 'Failed', 'Needs review'), timeout=40)
                saved = entries(job['session'])
                result = {row['message']['toolCallId']: row['message'] for row in saved
                          if row.get('message', {}).get('role') == 'toolResult'}
                assert sum(row.get('message', {}).get('role') == 'user' for row in saved) == 1
                assert (workspace / 'relocated.json').read_text(encoding='utf-8') == MANIFEST['content']
                assert (workspace / FIRST['path']).read_text(encoding='utf-8') == FIRST['content']
                assert not (workspace / 'blocked.txt').exists()
                assert result['checkpoint-10']['isError']
                proof = ui.jobs.checkpoint(job)
                if args.original_stall or args.leave_held:
                    assert ui.status.get() == 'Needs review' and proof['phase'] == 'needs_review', proof
                    assert not (workspace / SECOND['path']).exists()
                    if args.original_stall:
                        assert result['checkpoint-12']['isError']
                    else:
                        assert result['checkpoint-9']['isError']
                    ui.stop_button.invoke()
                    wait_for(root, lambda: ui.jobs.current() is None)
                else:
                    assert result['checkpoint-9']['isError'] and 'reopen' in json.dumps(result['checkpoint-9']).lower()
                    assert not any(row.get('data', {}).get('reason') == attempted['reason'] for row in saved)
                    assert ui.status.get() == 'Finished' and proof['phase'] == 'completed', proof
                    assert not result['checkpoint-11']['isError'] and not result['checkpoint-12']['isError']
                    assert (workspace / SECOND['path']).read_text(encoding='utf-8') == SECOND['content']
                    assert proof['plan']['steps'][0]['checkpointProof']['sha256'] == sha256(MANIFEST['content'].encode()).hexdigest()
                assert not proof['pending']
                print(json.dumps({
                    'visible_tk_and_pinned_rpc': True, 'native_qwen_requests': 0, 'original_user_messages': 1,
                    'invalid_checkpoint_plan_refused': result['checkpoint-9']['isError'],
                    'unrelated_write_refused': result['checkpoint-10']['isError'],
                    'exact_moved_file_preserved': True, 'checkpoint_phase': proof['phase'],
                    'original_stall_reproduced': args.original_stall, 'explicit_reopen_completed': proof['phase'] == 'completed',
                    'scripted_requests': count,
                }, indent=2))
            finally:
                if ui.rpc:
                    ui.rpc.close()
                    if ui.rpc.process.poll() is None:
                        ui.rpc.process.wait(timeout=10)
                if root.winfo_exists():
                    destroy_gui(root)
    finally:
        server.shutdown()
        server.server_close()


if __name__ == '__main__':
    main()
