import chroma from "chroma-js";
import { type FC, memo, type MouseEvent, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { cn } from "../../../../utils/bem";
import { clamp } from "../../../../utils/utilities";
import { TimelineContext } from "../../Context";
import type { TimelineRegion } from "../../Types";
import "./Keypoints.scss";
import { type Lifespan, visualizeLifespans } from "./Utils";

export interface KeypointsProps {
  idx?: number;
  region: TimelineRegion;
  startOffset: number;
  renderable: boolean;
  onSelectRegion?: (e: MouseEvent<HTMLDivElement>, id: string, select?: boolean) => void;
}

export const Keypoints: FC<KeypointsProps> = ({ idx, region, startOffset, renderable, onSelectRegion }) => {
  const { step, seekOffset, visibleWidth, length, readonly, regionAction } = useContext(TimelineContext);
  const { label, color, visible, sequence, selected, timeline, locked } = region;

  const extraSteps = useMemo(() => {
    return Math.round(visibleWidth / 2);
  }, [visibleWidth]);

  const minVisibleKeypointPosition = useMemo(() => {
    return clamp(seekOffset - extraSteps, 0, length);
  }, [seekOffset, extraSteps, length]);

  const maxVisibleKeypointPosition = useMemo(() => {
    return clamp(seekOffset + visibleWidth + extraSteps, 0, length);
  }, [seekOffset, visibleWidth, extraSteps, length]);

  const firstPoint = sequence[0];
  const start = firstPoint ? firstPoint.frame - 1 : 0;
  const offset = firstPoint ? start * step : startOffset;

  const styles = useMemo(
    () => ({
      "--offset": `${startOffset}px`,
      "--color": color,
      "--point-color": chroma(color).alpha(1).css(),
      "--lifespan-color": chroma(color)
        .alpha(visible ? 0.4 : 1)
        .css(),
    }),
    [startOffset, color, visible],
  );

  const lifespans = useMemo(() => {
    if (!renderable) return [];

    return visualizeLifespans(sequence, step, locked).map((span) => {
      // kevin: keep every keyframe of the span for segment hit-testing (points get culled below)
      (span as any).allFrames = span.points.map(({ frame }) => frame);
      span.points = span.points.filter(({ frame }) => {
        return frame >= minVisibleKeypointPosition && frame <= maxVisibleKeypointPosition;
      });

      return span;
    });
  }, [sequence, start, step, renderable, minVisibleKeypointPosition, maxVisibleKeypointPosition, locked]);

  const onSelectRegionHandler = useCallback(
    (e: MouseEvent<HTMLDivElement>, select?: boolean) => {
      e.stopPropagation();
      onSelectRegion?.(e, region.id, select);
    },
    [region.id, onSelectRegion],
  );

  // kevin: right-click on the line splits it, left-click picks a segment, the button deletes it
  const [cut, setCut] = useState<{ start: number; end: number | null } | null>(null);
  const cuttable = !timeline && !locked && !readonly && !!regionAction;

  useEffect(() => {
    if (!selected) setCut(null);
  }, [selected]);

  // kevin: a picked segment answers the Entf key (AppStore "delete" sends kevin-segment-delete)
  useEffect(() => {
    if (!cut) return;
    const mark = `${region.id}:${cut.start}`;

    document.body.dataset.kevinSegment = mark;
    const onDelete = () => {
      setCut(null);
      regionAction?.(null as any, "segment_delete", { regionId: region.id, frame: cut.start });
    };

    document.addEventListener("kevin-segment-delete", onDelete);
    return () => {
      document.removeEventListener("kevin-segment-delete", onDelete);
      if (document.body.dataset.kevinSegment === mark) delete document.body.dataset.kevinSegment;
    };
  }, [cut, region.id, regionAction]);

  const onSplit = useCallback(
    (e: MouseEvent, frame: number) => {
      setCut(null);
      regionAction?.(e, "segment_split", { regionId: region.id, frame });
    },
    [regionAction, region.id],
  );

  const onDeleteSegment = useCallback(
    (e: MouseEvent, frame: number) => {
      setCut(null);
      regionAction?.(e, "segment_delete", { regionId: region.id, frame });
    },
    [regionAction, region.id],
  );

  // will work only for TimelineRegions; sequence for them is 2 or even 1 point (1 for instants)
  const range = timeline ? sequence.map((s) => s.frame) : [];

  return (
    <div
      className={cn("keypoints").mod({ selected, timeline }).toClassName()}
      style={styles as any}
      data-id={region.id}
      data-start={range[0]}
      data-end={range[1]}
      data-locked={locked || undefined}
    >
      <div className={cn("keypoints").elem("label").toClassName()} onClick={onSelectRegionHandler}>
        <div className={cn("keypoints").elem("name").toClassName()}>{label}</div>
        <div className={cn("keypoints").elem("data").toClassName()}>
          <div className={cn("keypoints").elem("data-item").mod({ faded: true }).toClassName()}>{idx}</div>
        </div>
      </div>
      <div
        className={cn("keypoints").elem("keypoints").toClassName()}
        onClick={(e: any) => onSelectRegionHandler(e, true)}
      >
        <LifespansList
          lifespans={lifespans}
          step={step}
          visible={visible}
          offset={offset}
          cuttable={cuttable}
          cut={cut}
          onPick={setCut}
          onSplit={onSplit}
          onDeleteSegment={onDeleteSegment}
        />
      </div>
    </div>
  );
};

type Cut = { start: number; end: number | null } | null;

interface CutProps {
  cuttable?: boolean;
  cut?: Cut;
  onPick?: (cut: Cut) => void;
  onSplit?: (e: MouseEvent, frame: number) => void;
  onDeleteSegment?: (e: MouseEvent, frame: number) => void;
}

interface LifespansListProps extends CutProps {
  lifespans: Lifespan[];
  step: number;
  offset: number;
  visible: boolean;
}

const LifespansList: FC<LifespansListProps> = ({ lifespans, step, offset, visible, ...cutProps }) => {
  return (
    <>
      {lifespans.map((lifespan, i) => {
        const isLast = i + 1 === lifespans.length;
        const { points, allFrames, ...data } = lifespan as Lifespan & { allFrames: number[] };

        return (
          <LifespanItem
            key={`${i}-${points.length}-${isLast}-${visible}`}
            mainOffset={offset}
            step={step}
            isLast={isLast}
            visible={visible}
            points={points.map(({ frame }) => frame)}
            allFrames={allFrames}
            {...cutProps}
            {...data}
          />
        );
      })}
    </>
  );
};

interface LifespanItemProps extends CutProps {
  allFrames?: number[];
  mainOffset: number;
  width: string | number;
  step: number;
  start: number;
  offset: number;
  enabled: boolean;
  visible: boolean;
  isLast: boolean;
  points: number[];
  locked?: boolean;
}

const LifespanItem: FC<LifespanItemProps> = memo(
  ({
    mainOffset,
    width,
    start,
    step,
    offset,
    enabled,
    visible,
    isLast,
    points,
    locked,
    allFrames = [],
    cuttable,
    cut,
    onPick,
    onSplit,
    onDeleteSegment,
  }) => {
    const left = mainOffset + offset + step / 2;
    const right = isLast && enabled ? 0 : "auto";
    const finalWidth = isLast && enabled ? "auto" : width;
    const style = useMemo(() => {
      return { left, width: finalWidth, right };
    }, [left, right, finalWidth]);

    const lastFrame = allFrames[allFrames.length - 1];
    const openEnd = isLast && enabled;
    const canCut = !!cuttable && (allFrames.length > 1 || openEnd);

    const frameAt = (e: MouseEvent<HTMLDivElement>) => {
      const rect = e.currentTarget.getBoundingClientRect();

      return start + Math.round((e.clientX - rect.left) / step);
    };

    const segmentAt = (frame: number): Cut => {
      const before = allFrames.filter((f) => f <= frame);
      const segStart = before[before.length - 1] ?? allFrames[0];
      const segEnd = allFrames.find((f) => f > segStart) ?? null;

      if (segEnd === null && !openEnd) return null;
      return { start: segStart, end: segEnd };
    };

    const cutHere = canCut && cut && allFrames.includes(cut.start) ? cut : null;

    return (
      <div
        className={cn("keypoints")
          .elem("lifespan")
          .mod({ hidden: !visible, instant: !width, cuttable: canCut })
          .toClassName()}
        style={style}
        onMouseDown={
          canCut
            ? (e) => {
                if (e.button === 2) e.stopPropagation();
              }
            : undefined
        }
        onContextMenu={
          canCut
            ? (e) => {
                e.preventDefault();
                e.stopPropagation();
                const frame = frameAt(e);
                const inside = openEnd || frame < lastFrame;

                if (frame > start && inside && !allFrames.includes(frame)) onSplit?.(e, frame);
              }
            : undefined
        }
        onClick={
          canCut
            ? (e) => {
                if (e.button !== 0) return;
                onPick?.(segmentAt(frameAt(e)));
              }
            : undefined
        }
      >
        {cutHere && (
          <div
            className={cn("keypoints").elem("segment").toClassName()}
            style={{
              left: (cutHere.start - start) * step,
              ...(cutHere.end === null ? { right: 0 } : { width: (cutHere.end - cutHere.start) * step }),
            }}
          >
            <button
              type="button"
              className={cn("keypoints").elem("segment-delete").toClassName()}
              title="Diesen Abschnitt löschen (Box ist dort unsichtbar)"
              onMouseDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onDeleteSegment?.(e, cutHere.start);
              }}
            >
              Löschen
            </button>
          </div>
        )}
        {points.map((frame, i) => {
          const left = (frame - start) * step;

          return (
            <div
              key={i}
              className={cn("keypoints").elem("point").mod({ last: !!left, locked }).toClassName()}
              style={{ left }}
            />
          );
        })}
      </div>
    );
  },
);
