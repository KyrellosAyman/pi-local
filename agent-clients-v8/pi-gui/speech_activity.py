"""Independent CPU voice activity estimates for local speech timing checks."""

from functools import lru_cache
from hashlib import sha256
from pathlib import Path


MODEL = Path(__file__).resolve().parent / 'runtime/audio/speech-activity/silero_vad.onnx'
MODEL_SHA256 = '1a153a22f4509e292a94e67d6f9b85e8deb25b4988682b7e174c65279d8788e3'
MODEL_BYTES = 2327524
RATE = 16000
WINDOW = 512
CONTEXT = 64


@lru_cache(maxsize=1)
def detector():
    import onnxruntime as ort

    with MODEL.open('rb') as stream:
        data = stream.read(MODEL_BYTES + 1)
    if len(data) != MODEL_BYTES or sha256(data).hexdigest() != MODEL_SHA256:
        raise ValueError('The optional voice activity model does not match its pin.')
    options = ort.SessionOptions()
    options.intra_op_num_threads = options.inter_op_num_threads = 1
    try:
        return ort.InferenceSession(data, sess_options=options, providers=['CPUExecutionProvider'])
    except Exception as error:
        raise RuntimeError('The pinned CPU voice activity model could not load.') from error


def last_voice_activity_end(pcm, rate):
    import numpy as np

    if rate != RATE or not MODEL.is_file() or not len(pcm):
        return None
    engine = detector()
    samples = pcm.astype(np.float32) / 32768
    memory = np.zeros((2, 1, 128), dtype=np.float32)
    window = np.zeros((1, CONTEXT + WINDOW), dtype=np.float32)
    sample_rate = np.asarray(rate, dtype=np.int64)
    active_since = quiet_since = completed_end = None
    for start in range(0, len(samples), WINDOW):
        chunk = samples[start:start + WINDOW]
        window[0, CONTEXT:] = 0
        window[0, CONTEXT:CONTEXT + len(chunk)] = chunk
        try:
            confidence, memory = engine.run(None, {'input': window, 'state': memory, 'sr': sample_rate})
        except Exception as error:
            raise RuntimeError('CPU voice activity inference did not finish.') from error
        probability = float(confidence.item())
        if not np.isfinite(probability) or not 0 <= probability <= 1:
            raise ValueError('The optional voice activity model returned an invalid probability.')
        window[0, :CONTEXT] = window[0, -CONTEXT:]
        if probability >= .5:
            if active_since is None:
                active_since = start
            quiet_since = None
        elif active_since is not None and probability < .35:
            if quiet_since is None:
                quiet_since = start
            if start - quiet_since >= 3 * WINDOW:
                if quiet_since - active_since >= rate // 4:
                    completed_end = quiet_since
                active_since = quiet_since = None
    if active_since is not None and len(samples) - active_since >= rate // 4:
        completed_end = len(samples)
    return min(len(samples), completed_end + round(.03 * rate)) / rate if completed_end is not None else None
