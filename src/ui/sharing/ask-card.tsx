// Someone asks the owner for something: to join a session, with the code
// both screens show, or to write in it. Allow or deny, right there.

import { memo, useState } from 'react';
import { Text, View } from 'react-native';

import { answerAsk } from '@/floon/actions';
import type { AskShown } from '@/floon/hooks';
import { Button } from '@/ui/kit/button';
import { makeStyles } from '@/ui/kit/styles';
import { attempt } from '@/ui/kit/tell';
import { FONTS, radius, space, type } from '@/ui/kit/theme';

/** Someone's ask; `raised` on a surface such as a sheet's: outlined, to stand out from it. */
export const AskCard = memo(function AskCard({ ask, raised }: { ask: AskShown; raised?: boolean }) {
  const styles = useStyles();
  // Answered: floon takes the ask away; until then, no second answer.
  const [answered, setAnswered] = useState(false);
  const join = ask.kind === 'join';
  const reply = (allow: boolean) => {
    setAnswered(true);
    const title = allow
      ? join
        ? `${ask.who} was not let in`
        : `Writing was not given to ${ask.who}`
      : `${ask.who} was not turned down`;
    attempt(title, () =>
      answerAsk(ask.machine, ask.id, allow).catch((error: unknown) => {
        setAnswered(false);
        throw error;
      }),
    );
  };
  return (
    <View style={[styles.card, raised ? styles.raised : null]}>
      <Text style={styles.title} numberOfLines={1}>
        {join ? `${ask.who} wants to join` : `${ask.who} asks to write`}
      </Text>
      <Text style={styles.detail} numberOfLines={1}>
        {join ? `${ask.label} · ${ask.device}` : ask.label}
      </Text>
      {ask.kind === 'join' ? (
        <View style={styles.code}>
          <Text style={styles.codeText} accessibilityLabel={`Code ${ask.code.split('').join(' ')}`}>
            {spaced(ask.code)}
          </Text>
          <Text style={styles.detail}>Allow only if they see the same code.</Text>
        </View>
      ) : null}
      <View style={styles.actions}>
        <View style={styles.action}>
          <Button title="Deny" onPress={() => reply(false)} disabled={answered} />
        </View>
        <View style={styles.action}>
          <Button kind="primary" title={join ? 'Allow' : 'Let write'} onPress={() => reply(true)} disabled={answered} />
        </View>
      </View>
    </View>
  );
});

/** A code of six digits as two groups of three, read more easily: `123 456`. */
function spaced(code: string): string {
  return code.length === 6 ? `${code.slice(0, 3)} ${code.slice(3)}` : code;
}

const useStyles = makeStyles((theme) => ({
  card: { gap: space.xs, padding: space.l, borderRadius: radius.l, backgroundColor: theme.surface },
  raised: { borderWidth: 1, borderColor: theme.separator },
  title: { ...type.title, color: theme.text },
  detail: { ...type.footnote, color: theme.secondary },
  code: { alignItems: 'center', gap: space.xs, paddingVertical: space.m },
  codeText: { fontFamily: FONTS.mono, fontSize: 32, letterSpacing: 2, color: theme.text },
  actions: { flexDirection: 'row', gap: space.s, paddingTop: space.s },
  action: { flex: 1 },
}));
