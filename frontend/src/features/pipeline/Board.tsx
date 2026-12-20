// The pipeline board (spec 2.4, 3.6): a summary bar, six stage columns, and drag to move a card.
// A move shows at once, from the moves still being saved, and is then saved. If the save fails, that card goes back and a message says so.
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  pointerWithin,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragMoveEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import type { KeyboardEvent, ReactNode } from 'react';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import type { Deal, StageInfo, StageKey } from '../../api/types';
import { applyMove, boardTotals, columnTotals, countOthers, sortColumn } from '../../lib/deals';
import { errorText } from '../../lib/forms';
import { money } from '../../lib/format';
import { BoardColumn } from './BoardColumn';
import { DealCardView, DraggableCard } from './DealCard';

export interface MoveInput {
  id: number;
  stage: StageKey;
  position: number;
}

// A move that is still being saved. It is shown until its own save settles, whatever the others do.
interface PendingMove extends MoveInput {
  key: number;
}

// A drag in progress. `index` is where the card would land among the other cards of `stage`.
interface DragState {
  dealId: number;
  origin: { stage: StageKey; index: number };
  stage: StageKey;
  index: number;
  source: 'pointer' | 'keyboard';
}

interface BoardProps {
  deals: Deal[];
  stages: StageInfo[];
  today: string;
  onMove: (move: MoveInput) => Promise<unknown>;
  onAddDeal: (stage: StageKey) => void;
}

// Where a pointer drag would drop, from the cards on screen. The "Drop here" slot pushes the cards below it down,
// so their middles are measured without that push. This keeps the answer steady as the slot moves.
function dropIndexFor(stage: StageKey, drag: DragState, centerY: number): number {
  const column = document.querySelector<HTMLElement>(`[data-stage="${stage}"]`);
  if (!column) return 0;
  const cards = Array.from(column.querySelectorAll<HTMLElement>('[data-deal-id]')).filter(
    (card) => Number(card.dataset.dealId) !== drag.dealId,
  );
  const slot = column.querySelector<HTMLElement>('[data-drop-slot]');
  const slotSpace = slot && drag.stage === stage ? slot.getBoundingClientRect().height + 8 : 0;
  let index = 0;
  cards.forEach((card, position) => {
    const rect = card.getBoundingClientRect();
    const middle = rect.top + rect.height / 2 - (drag.stage === stage && position >= drag.index ? slotSpace : 0);
    if (middle < centerY) index += 1;
  });
  return index;
}

export function Board({ deals, stages, today, onMove, onAddDeal }: BoardProps) {
  const navigate = useNavigate();
  // Moves still being saved, shown on top of the server's deals. A failed save takes back only its own move, so the
  // other cards stay where they were dropped until their saves settle.
  const [pendingMoves, setPendingMoves] = useState<PendingMove[]>([]);
  const nextMoveKey = useRef(0);
  const [drag, setDrag] = useState<DragState | null>(null);
  const dragRef = useRef<DragState | null>(null);
  const suppressClick = useRef(false);
  const [moveError, setMoveError] = useState<string | null>(null);
  // The card a keyboard move just placed. It gets focus once the board shows the move.
  const focusAfterMove = useRef<number | null>(null);
  const shown = useMemo(
    () =>
      pendingMoves.reduce((list, move) => applyMove(list, stages, move.id, move.stage, move.position, today), deals),
    [pendingMoves, deals, stages, today],
  );
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  useEffect(() => {
    const dealId = focusAfterMove.current;
    if (dealId === null) return;
    focusAfterMove.current = null;
    document.querySelector<HTMLElement>(`[data-deal-id="${dealId}"]`)?.focus();
  }, [shown]);

  function setDragState(next: DragState | null) {
    dragRef.current = next;
    setDrag(next);
  }

  function openDeal(deal: Deal) {
    if (suppressClick.current) return;
    navigate(`/deals/${deal.id}`);
  }

  function commit(state: DragState) {
    setDragState(null);
    if (state.stage === state.origin.stage && state.index === state.origin.index) return;
    const move: MoveInput = { id: state.dealId, stage: state.stage, position: state.index };
    const key = nextMoveKey.current++;
    setPendingMoves((moves) => [...moves, { ...move, key }]);
    setMoveError(null);
    if (state.source === 'keyboard') focusAfterMove.current = state.dealId;
    onMove(move)
      .catch((error: unknown) => {
        setMoveError(`The move didn't save. ${errorText(error)}`);
      })
      .finally(() => {
        // Settled either way. A saved move is now in the server's deals, and a failed one goes back to where it was.
        setPendingMoves((moves) => moves.filter((pendingMove) => pendingMove.key !== key));
      });
  }

  function startDrag(deal: Deal, source: DragState['source']): DragState {
    const index = sortColumn(shown, deal.stage).findIndex((card) => card.id === deal.id);
    const state: DragState = {
      dealId: deal.id,
      origin: { stage: deal.stage, index },
      stage: deal.stage,
      index,
      source,
    };
    setDragState(state);
    return state;
  }

  // Pointer drags (dnd-kit).
  function handleDragStart(event: DragStartEvent) {
    const deal = shown.find((card) => card.id === Number(event.active.data.current?.dealId));
    if (deal) startDrag(deal, 'pointer');
  }

  function handleDragMove(event: DragMoveEvent) {
    const current = dragRef.current;
    const overStage = event.over?.id;
    const rect = event.active.rect.current.translated;
    if (!current || current.source !== 'pointer' || !overStage || !rect) return;
    const stage = String(overStage) as StageKey;
    const index = dropIndexFor(stage, current, rect.top + rect.height / 2);
    if (stage !== current.stage || index !== current.index) setDragState({ ...current, stage, index });
  }

  function handleDragEnd(event: DragEndEvent) {
    const current = dragRef.current;
    // A drag ends with a click on the card under the pointer. That click must not open the deal.
    suppressClick.current = true;
    setTimeout(() => {
      suppressClick.current = false;
    }, 0);
    if (!current) return;
    if (!event.over) {
      setDragState(null);
      return;
    }
    commit(current);
  }

  // Keyboard moves: Space picks up and drops, arrows move, Escape cancels.
  function handleCardKeyDown(event: KeyboardEvent<HTMLElement>, deal: Deal) {
    const current = dragRef.current;
    if (event.key === 'Enter' && !current) {
      event.preventDefault();
      navigate(`/deals/${deal.id}`);
      return;
    }
    if (event.key === ' ' || event.key === 'Spacebar') {
      event.preventDefault();
      if (!current) startDrag(deal, 'keyboard');
      else if (current.source === 'keyboard') commit(current);
      return;
    }
    if (!current || current.source !== 'keyboard') return;
    if (event.key === 'Escape') {
      event.preventDefault();
      setDragState(null);
      return;
    }
    const stageKeys = stages.map((stage) => stage.key);
    const next = { ...current };
    if (event.key === 'ArrowUp') next.index = Math.max(0, current.index - 1);
    else if (event.key === 'ArrowDown')
      next.index = Math.min(countOthers(shown, current.stage, current.dealId), current.index + 1);
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      const at = stageKeys.indexOf(current.stage);
      const to = stageKeys[Math.max(0, Math.min(stageKeys.length - 1, at + (event.key === 'ArrowLeft' ? -1 : 1)))];
      next.stage = to;
      next.index = Math.min(current.index, countOthers(shown, to, current.dealId));
    } else return;
    event.preventDefault();
    setDragState(next);
  }

  // dnd-kit may call a handler it was given earlier, so the pointer callbacks always go through the latest render.
  const pointer = useRef({ start: handleDragStart, move: handleDragMove, end: handleDragEnd });
  useLayoutEffect(() => {
    pointer.current = { start: handleDragStart, move: handleDragMove, end: handleDragEnd };
  });

  const activeDrag = drag;
  const activeDeal = activeDrag ? shown.find((card) => card.id === activeDrag.dealId) : undefined;
  const stageName = (key: StageKey) => stages.find((stage) => stage.key === key)?.label ?? key;

  // The cards of one column, with the "Drop here" slot at the drop position. The dragged card stays where it was.
  function columnItems(stage: StageKey): ReactNode[] {
    const targeting = activeDrag && activeDrag.stage === stage ? activeDrag : null;
    const items: ReactNode[] = [];
    let others = 0;
    let slotPlaced = false;
    const placeSlot = () => {
      if (targeting && !slotPlaced && others === targeting.index) {
        items.push(
          <div key="drop-slot" className="drop-slot" data-drop-slot aria-hidden="true">
            Drop here
          </div>,
        );
        slotPlaced = true;
      }
    };
    for (const deal of sortColumn(shown, stage)) {
      const ghost = activeDrag?.dealId === deal.id;
      if (!ghost) {
        placeSlot();
        others += 1;
      }
      items.push(
        <DraggableCard
          key={deal.id}
          deal={deal}
          today={today}
          stageName={stageName(stage)}
          ghost={ghost}
          onKeyDown={handleCardKeyDown}
          onOpen={openDeal}
        />,
      );
    }
    placeSlot();
    return items;
  }

  const open = boardTotals(shown);
  const announcement =
    activeDrag && activeDeal
      ? `${activeDeal.name}: ${stageName(activeDrag.stage)}, place ${activeDrag.index + 1}.`
      : '';

  return (
    <>
      <section className="summary-bar" aria-label="Summary">
        <div>
          <div className="summary-label">Open deals</div>
          <div className="summary-value num">{open.count}</div>
        </div>
        <div>
          <div className="summary-label">Total value</div>
          <div className="summary-value num">{money(open.value)}</div>
        </div>
        <div>
          <div className="summary-label">Expected revenue</div>
          <div className="summary-value num is-sea">{money(open.expected)}</div>
        </div>
      </section>
      {moveError ? (
        <p className="field-error" role="alert">
          {moveError}
        </p>
      ) : null}
      <div className="visually-hidden" aria-live="polite">
        {announcement}
      </div>
      <DndContext
        sensors={sensors}
        collisionDetection={pointerWithin}
        onDragStart={(event) => pointer.current.start(event)}
        onDragMove={(event) => pointer.current.move(event)}
        onDragEnd={(event) => pointer.current.end(event)}
        onDragCancel={() => setDragState(null)}
      >
        <div className="board">
          {stages.map((stage) => (
            <BoardColumn
              key={stage.key}
              stage={stage.key}
              label={stage.label}
              open={stage.open}
              totals={columnTotals(shown, stage.key)}
              onAdd={onAddDeal}
            >
              {columnItems(stage.key)}
            </BoardColumn>
          ))}
        </div>
        {/* No drop animation: the card has already moved, and a new drag must be able to start at once. */}
        <DragOverlay dropAnimation={null}>
          {activeDeal && activeDrag ? <DealCardView deal={activeDeal} today={today} state="dragging" /> : null}
        </DragOverlay>
      </DndContext>
    </>
  );
}
