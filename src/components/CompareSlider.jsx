import { useId, useState } from 'react';

/**
 * Before and after on the same spot of the same photo. The finished image sits
 * on top of the original and is clipped at the handle, so dragging wipes
 * between the two. The handle is a real range input, so it also works with the
 * arrow keys and reads out as a slider.
 */
export function CompareSlider({ beforeSrc, afterSrc, alt, busy, ratio, afterLabel }) {
  const [position, setPosition] = useState(50);
  const labelId = useId();

  return (
    <div className="compare">
      <div className="compare__frame" style={{ '--ratio': ratio }}>
        <img className="compare__img" src={beforeSrc} alt={alt} draggable="false" />

        <div className="compare__after" style={{ clipPath: `inset(0 0 0 ${position}%)` }}>
          <img className="compare__img" src={afterSrc} alt="" draggable="false" />
        </div>

        <div className="compare__divider" style={{ left: `${position}%` }} aria-hidden="true">
          <span className="compare__grip">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 6 4 12l5 6" />
              <path d="m15 6 5 6-5 6" />
            </svg>
          </span>
        </div>

        <span className="compare__tag compare__tag--before" aria-hidden="true">Original</span>
        <span className="compare__tag compare__tag--after" aria-hidden="true">{afterLabel}</span>

        {busy ? (
          <div className="compare__busy">
            <span className="spinner" aria-hidden="true" />
            <span>Working</span>
          </div>
        ) : null}

        <input
          className="compare__range"
          type="range"
          min="0"
          max="100"
          step="1"
          value={position}
          onChange={(event) => setPosition(Number(event.target.value))}
          aria-labelledby={labelId}
          aria-valuetext={`Showing the finished photo from ${position} percent across`}
        />
      </div>

      <p className="compare__hint" id={labelId}>
        Drag the handle, or use the arrow keys, to wipe between the original and the finished photo.
      </p>
    </div>
  );
}
