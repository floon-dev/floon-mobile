// A conversation, newest at the bottom, on Legend List: it opens at its
// end and follows it while the user is there, so that a reply that grows
// stays in view; scrolled back to its start, it reads what came before and
// keeps what the user sees in place; a prompt sent from here shows at the
// top with the reply below it; a button goes back to the latest. What is
// below it, the composer and a question, floats over its end and rises with
// the keyboard (keyboard.ts).

import { KeyboardAwareLegendList } from '@legendapp/list/keyboard';
import type { LegendListRef, LegendListRenderItemProps } from '@legendapp/list/react-native';
import { type ReactNode, useCallback, useMemo, useRef } from 'react';
import { View } from 'react-native';
import { KeyboardStickyView } from 'react-native-keyboard-controller';

import type { Conversation, PaneId } from '@/protocol';
import { Contained } from '@/ui/kit/crash-view';
import { makeStyles } from '@/ui/kit/styles';
import { space } from '@/ui/kit/theme';

import { ItemView } from '../entry-view';
import { ShownMachine } from '../prompt-files';
import { ShownSession } from '../tool-images';
import { useEarlier } from './earlier';
import { RowKey, ShownList, useHold } from './keep-in-place';
import { CloseKeyboard, useListKeyboard } from './keyboard';
import { useLatest } from './latest';
import { useMoving } from './moving';
import { EarlierHeader, EdgeFade, JUMP_AREA, JumpToLatest, Working } from './parts';
import { type Row, spaceBefore, useParsedAhead, useRows, useShownWorking, useSteadyEntries } from './rows';
import { useSentPrompt } from './sent-prompt';

interface Props {
  machine: string;
  pane: PaneId;
  conversation: Conversation;
  /** The agent works: a row under the last says so. */
  working: boolean;
  /** How many prompts were sent from this screen: the next to show goes to the top. */
  sent: number;
  /** What is below the conversation, the composer: it floats over the list's end, above the keyboard. */
  below: ReactNode;
}

/** How near its start, in screens, the list reads the entries before: soon enough that they are there when reached. */
const START_NEAR = 1.5;

export function ConversationList({ machine, pane, conversation, working, sent, below }: Props) {
  const styles = useStyles();
  const list = useRef<LegendListRef>(null);
  const { belowRef, onBelowLayout, contentInsetEndAdjustment, freeze, toEnd, closeKeyboard, bottom } =
    useListKeyboard(list);
  const moving = useMoving();
  const entries = useSteadyEntries(conversation.entries, moving.moving);
  const shownWorking = useShownWorking(working, conversation.entries);
  const items = useRows(entries, shownWorking, conversation.waiting);
  useParsedAhead(conversation.entries, shownWorking);
  const earlier = useEarlier(machine, pane, conversation);
  // The list holds still, rather than following its end, from when a prompt
  // is sent or a row opens until the user scrolls or goes to the latest.
  const { holding, hold, release } = useHold();
  const shown = useMemo(() => ({ list, hold }), [hold]);
  const prompt = useSentPrompt(toEnd, items, sent, hold);
  const latest = useLatest(list, items.at(-1)?.id);
  const session = useMemo(() => ({ pane, session: conversation.session }), [pane, conversation.session]);
  // The user takes the list over: it no longer holds still.
  const { onScrollBeginDrag } = moving;
  const { stop } = prompt;
  const beginDrag = useCallback(() => {
    release();
    stop();
    onScrollBeginDrag();
  }, [release, stop, onScrollBeginDrag]);
  const toLatest = useCallback(() => {
    release();
    void toEnd(false);
  }, [release, toEnd]);
  return (
    <ShownMachine value={machine}>
      <ShownSession value={session}>
        <ShownList value={shown}>
          <View style={styles.conversation}>
            <KeyboardAwareLegendList
              ref={list}
              style={styles.conversation}
              data={items}
              keyExtractor={keyOf}
              getItemType={typeOf}
              renderItem={renderRow}
              recycleItems
              // A row shows once it is measured, never first where it was reckoned to be.
              experimental_hideItemsUntilMeasured
              contentContainerStyle={styles.rows}
              contentInsetEndAdjustment={contentInsetEndAdjustment}
              freeze={freeze}
              // The keyboard lifts the rows with it, and leaves them when it goes:
              // closing it after a prompt is sent moves nothing.
              keyboardLiftBehavior="persistent"
              keyboardOffset={bottom}
              // Newest at the bottom: a short conversation sits above the composer.
              alignItemsAtEnd
              initialScrollAtEnd
              onReady={latest.placed}
              // At the end, the list follows what comes and grows there, unless it holds still.
              maintainScrollAtEnd={!holding}
              // Rows read before the first, and rows that change size, do not move what the user sees.
              maintainVisibleContentPosition
              anchoredEndSpace={prompt.anchoredEndSpace}
              onStartReached={earlier.more}
              onStartReachedThreshold={START_NEAR}
              onScrollBeginDrag={beginDrag}
              onScrollEndDrag={moving.onScrollEndDrag}
              onMomentumScrollBegin={moving.onMomentumScrollBegin}
              onMomentumScrollEnd={moving.onMomentumScrollEnd}
              keyboardDismissMode="interactive"
              keyboardShouldPersistTaps="handled"
              ListHeaderComponent={<EarlierHeader earlier={earlier} />}
              ListFooterComponentStyle={styles.end}
              ListFooterComponent={<View />}
            />
            <EdgeFade edge="top" />
            <KeyboardStickyView offset={{ closed: 0, opened: bottom }} style={styles.below} pointerEvents="box-none">
              {/* Over the list's end, above what is below: the fade, and the button to the latest. */}
              <View style={styles.above} pointerEvents="box-none">
                <EdgeFade edge="bottom" />
                {latest.away && !prompt.arriving ? <JumpToLatest fresh={latest.fresh} onPress={toLatest} /> : null}
              </View>
              <View ref={belowRef} onLayout={onBelowLayout}>
                <CloseKeyboard value={closeKeyboard}>{below}</CloseKeyboard>
              </View>
            </KeyboardStickyView>
          </View>
        </ShownList>
      </ShownSession>
    </ShownMachine>
  );
}

function keyOf(row: Row): string {
  return row.id;
}

/** A prompt waiting is drawn as the prompt it becomes, in the same kind of row. */
function typeOf(row: Row): Row['type'] {
  return row.type === 'waiting' ? 'prompt' : row.type;
}

/** A row with the space above it; one that cannot be drawn, say of Markdown the app does not expect, takes only itself down. */
function renderRow({ item, index, data }: LegendListRenderItemProps<Row>) {
  return (
    <Contained of={item}>
      <RowKey value={item.id}>
        <View style={{ paddingTop: spaceBefore(data[index - 1], item) }}>
          {item.type === 'working' ? <Working waits={item.waits} /> : <ItemView item={item} />}
        </View>
      </RowKey>
    </Contained>
  );
}

const useStyles = makeStyles(() => ({
  conversation: { flex: 1 },
  below: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  // As tall as the button to the latest and the space under it.
  above: { height: JUMP_AREA },
  rows: { paddingHorizontal: space.l, paddingTop: space.l },
  // The space the list ends with, under its last row.
  end: { height: space.xl },
}));
