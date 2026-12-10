import { useCallback, useEffect, useRef, useState } from 'react';
import {
  quantize,
  addGrain,
  GRAIN_LEVELS,
  TONE_LEVELS,
  SOFTEN_SCALE,
  JPEG_QUALITY,
  DEFAULTS,
  grainPercent,
  toneStep,
} from '../lib/grain.js';
import { CompareSlider } from './CompareSlider.jsx';
import { DownloadIcon, ImageIcon, UploadIcon } from './Icons.jsx';

export { quantize, addGrain };

const MAX_PIXELS = 40_000_000;

/**
 * Runs the whole finish on a canvas and hands back a JPEG.
 *
 * Order matters. The tones are stepped first, while the picture is still at
 * full size, then the resample softens those steps the way a lens does, and
 * the grain goes on last so it stays sharp, one grain per output pixel.
 */
async function renderFinish(bitmap, settings) {
  const canvas = document.createElement('canvas');
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;

  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(bitmap, 0, 0);

  const step = toneStep(settings.tone);
  const tones = ctx.getImageData(0, 0, canvas.width, canvas.height);
  quantize(tones.data, step);
  ctx.putImageData(tones, 0, 0);

  if (settings.soften) {
    const small = document.createElement('canvas');
    small.width = Math.max(1, Math.round(canvas.width * SOFTEN_SCALE));
    small.height = Math.max(1, Math.round(canvas.height * SOFTEN_SCALE));

    const smallCtx = small.getContext('2d');
    smallCtx.imageSmoothingEnabled = true;
    smallCtx.imageSmoothingQuality = 'high';
    smallCtx.drawImage(canvas, 0, 0, small.width, small.height);

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(small, 0, 0, canvas.width, canvas.height);
  }

  const percent = grainPercent(settings.grain);
  if (percent > 0) {
    const grained = ctx.getImageData(0, 0, canvas.width, canvas.height);
    addGrain(grained.data, percent);
    ctx.putImageData(grained, 0, 0);
  }

  const blob = await new Promise((resolve, reject) => {
    canvas.toBlob(
      (made) => (made ? resolve(made) : reject(new Error('The browser could not write the JPEG.'))),
      'image/jpeg',
      JPEG_QUALITY,
    );
  });

  canvas.width = 0;
  canvas.height = 0;
  return blob;
}

function baseName(fileName) {
  return fileName.replace(/\.[^.]+$/, '') || 'photo';
}

function readableSize(bytes) {
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** One row of mutually exclusive choices, as real radio buttons. */
function ChoiceGroup({ legend, help, options, value, onChange, disabled }) {
  return (
    <fieldset className="field" disabled={disabled}>
      <legend className="field__legend">{legend}</legend>
      <div className="choices">
        {options.map((option) => (
          <label
            key={option.id}
            className={`choice${value === option.id ? ' choice--on' : ''}`}
          >
            <input
              type="radio"
              name={legend}
              value={option.id}
              checked={value === option.id}
              onChange={() => onChange(option.id)}
            />
            <span>{option.label}</span>
          </label>
        ))}
      </div>
      <p className="field__help">{help}</p>
    </fieldset>
  );
}

export function ImageCleaner() {
  const [source, setSource] = useState(null);
  const [settings, setSettings] = useState(DEFAULTS);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [dragging, setDragging] = useState(false);

  const bitmapRef = useRef(null);
  const inputRef = useRef(null);
  const runRef = useRef(0);

  const loadFile = useCallback(async (file) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('That file is not an image. Pick a JPEG, PNG or WebP.');
      return;
    }

    setError('');
    setBusy(true);

    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });

      if (bitmap.width * bitmap.height > MAX_PIXELS) {
        bitmap.close();
        setError('That photo is larger than this page can hold in memory. Try one under 40 megapixels.');
        setBusy(false);
        return;
      }

      bitmapRef.current?.close?.();
      bitmapRef.current = bitmap;

      setSource((old) => {
        if (old) URL.revokeObjectURL(old.url);
        return {
          url: URL.createObjectURL(file),
          name: file.name || 'photo.jpg',
          width: bitmap.width,
          height: bitmap.height,
        };
      });
    } catch {
      setError('That image could not be opened. It may be damaged or in a format this browser does not read.');
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    const bitmap = bitmapRef.current;
    if (!bitmap || !source) return undefined;

    let live = true;
    const run = ++runRef.current;
    setBusy(true);

    // A beat before the heavy pass, so the busy state actually paints, and so
    // dragging across the choices does not queue up a render for each one.
    const timer = setTimeout(async () => {
      try {
        const blob = await renderFinish(bitmap, settings);
        if (!live || run !== runRef.current) return;

        setResult((old) => {
          if (old) URL.revokeObjectURL(old.url);
          return { url: URL.createObjectURL(blob), size: blob.size };
        });
        setError('');
      } catch (failure) {
        if (live) setError(failure.message || 'The finish could not be applied to this photo.');
      } finally {
        if (live) setBusy(false);
      }
    }, 180);

    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [source, settings]);

  useEffect(() => () => {
    bitmapRef.current?.close?.();
  }, []);

  const useSample = async () => {
    setError('');
    try {
      const response = await fetch('sample.png');
      if (!response.ok) throw new Error('missing');
      const blob = await response.blob();
      if (!blob.type.startsWith('image/')) throw new Error('not an image');
      await loadFile(new File([blob], 'sample.png', { type: blob.type }));
    } catch {
      setError('The sample photo could not be loaded.');
    }
  };

  const onDrop = (event) => {
    event.preventDefault();
    setDragging(false);
    loadFile(event.dataTransfer.files?.[0]);
  };

  if (!source) {
    return (
      <section className="panel drop-panel" aria-labelledby="drop-title">
        <div
          className={`drop${dragging ? ' drop--over' : ''}`}
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
        >
          <ImageIcon className="drop__art" />
          <h2 className="drop__title" id="drop-title">Start with a photo</h2>
          <p className="drop__text">
            Drop it here, or choose a file. It is processed on this page, in your browser.
            Nothing is uploaded anywhere.
          </p>

          <div className="drop__actions">
            <button type="button" className="btn btn--primary" onClick={() => inputRef.current?.click()}>
              <UploadIcon />
              Choose a photo
            </button>
            <button type="button" className="btn btn--quiet" onClick={useSample}>
              Try the sample
            </button>
          </div>

          <input
            ref={inputRef}
            className="visually-hidden"
            type="file"
            accept="image/*"
            onChange={(event) => {
              loadFile(event.target.files?.[0]);
              event.target.value = '';
            }}
          />
        </div>

        {error ? <p className="notice notice--bad" role="alert">{error}</p> : null}
      </section>
    );
  }

  const fileName = `${baseName(source.name)}-film-grain.jpg`;

  return (
    <div className="work">
      <section className="panel panel--stage" aria-label="Before and after">
        {result ? (
          <CompareSlider
            beforeSrc={source.url}
            afterSrc={result.url}
            alt={`${source.name}, before the finish is applied`}
            busy={busy}
            ratio={source.width / source.height}
            afterLabel={settings.grain === 'none' ? 'Finished' : 'With grain'}
          />
        ) : (
          <div className="stage-wait">
            <span className="spinner" aria-hidden="true" />
            <p>Working on your photo</p>
          </div>
        )}
      </section>

      <section className="panel panel--controls" aria-label="Finish">
        <ChoiceGroup
          legend="Grain"
          help="Random brightness noise on every pixel, the way a sensor adds it."
          options={GRAIN_LEVELS}
          value={settings.grain}
          onChange={(grain) => setSettings((old) => ({ ...old, grain }))}
          disabled={busy && !result}
        />

        <ChoiceGroup
          legend="Tone steps"
          help="How finely the tones are graded. A camera JPEG does not hold perfectly smooth gradients."
          options={TONE_LEVELS}
          value={settings.tone}
          onChange={(tone) => setSettings((old) => ({ ...old, tone }))}
          disabled={busy && !result}
        />

        <div className="field">
          <label className="switch">
            <input
              type="checkbox"
              checked={settings.soften}
              onChange={(event) => setSettings((old) => ({ ...old, soften: event.target.checked }))}
            />
            <span className="switch__track" aria-hidden="true"><span className="switch__dot" /></span>
            <span className="switch__label">Lens softness</span>
          </label>
          <p className="field__help">
            Resamples the picture down and back up, so edges are not perfectly pixel sharp.
          </p>
        </div>

        <div className="actions">
          <a
            className={`btn btn--primary btn--wide${result ? '' : ' btn--off'}`}
            href={result ? result.url : undefined}
            download={fileName}
            aria-disabled={result ? undefined : 'true'}
            onClick={(event) => {
              if (!result) event.preventDefault();
            }}
          >
            <DownloadIcon />
            Download JPEG
          </a>

          <button
            type="button"
            className="btn btn--quiet btn--wide"
            onClick={() => {
              bitmapRef.current?.close?.();
              bitmapRef.current = null;
              setSource((old) => {
                if (old) URL.revokeObjectURL(old.url);
                return null;
              });
              setResult((old) => {
                if (old) URL.revokeObjectURL(old.url);
                return null;
              });
              setSettings(DEFAULTS);
            }}
          >
            Use another photo
          </button>
        </div>

        <dl className="readout">
          <div><dt>Size</dt><dd>{source.width} x {source.height}</dd></div>
          <div><dt>JPEG</dt><dd>{result ? readableSize(result.size) : 'working'}</dd></div>
          <div><dt>Settings</dt><dd>
            grain {grainPercent(settings.grain)}%, step {toneStep(settings.tone)},
            {settings.soften ? ` resample ${Math.round(SOFTEN_SCALE * 100)}%,` : ''} quality {Math.round(JPEG_QUALITY * 100)}
          </dd></div>
        </dl>

        {error ? <p className="notice notice--bad" role="alert">{error}</p> : null}
      </section>
    </div>
  );
}
