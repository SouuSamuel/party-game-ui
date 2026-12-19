import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  Keyboard,
  LayoutAnimation,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  TextInput,
  View,
  type KeyboardEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type StyleProp,
  type TextInputProps,
  type ViewStyle
} from 'react-native';
import { keyboardOverlap, keyboardTopInWindow, revealDelta } from '../utils/keyboard';

type Measurable = { measureInWindow: (callback: (x: number, y: number, width: number, height: number) => void) => void };

const RevealContext = createContext<(() => void) | null>(null);

/** Lets a text field ask its screen to scroll it into view when it gets focus. */
export function useKeyboardReveal() {
  return useContext(RevealContext);
}

/** A plain TextInput that scrolls itself above the keyboard when focused inside a KeyboardScroll. */
export function RevealTextInput(props: TextInputProps) {
  const reveal = useKeyboardReveal();
  return (
    <TextInput
      {...props}
      onFocus={(event) => {
        reveal?.();
        props.onFocus?.(event);
      }}
    />
  );
}

const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

/**
 * Scrollable page that keeps the focused text field above the on-screen keyboard.
 *
 * Android draws edge to edge (Expo SDK 54), so the window no longer shrinks when the keyboard opens
 * and KeyboardAvoidingView without a behavior did nothing: the keyboard covered the field.
 * Here we measure where the keyboard starts, pad the page by exactly the covered part, then
 * scroll the focused field to just above the keyboard. Works on iOS and Android, JS only.
 */
export function KeyboardScroll({ children, contentContainerStyle, style }: { children: ReactNode; contentContainerStyle?: StyleProp<ViewStyle>; style?: StyleProp<ViewStyle> }) {
  const frame = useRef<View>(null);
  const scroll = useRef<ScrollView>(null);
  const offset = useRef(0);
  const keyboardTop = useRef<number | null>(null);
  const [padding, setPadding] = useState(0);

  const reveal = useCallback(() => {
    const top = keyboardTop.current;
    const input = TextInput.State?.currentlyFocusedInput?.() as unknown as Measurable | null;
    if (top === null || !input?.measureInWindow || !frame.current) return;
    frame.current.measureInWindow((_x, y, _width, height) => {
      const visible = { top: y, bottom: Math.min(y + height, top) };
      input.measureInWindow((_ix, inputY, _iw, inputHeight) => {
        const delta = revealDelta({ top: inputY, bottom: inputY + inputHeight }, visible);
        if (Math.abs(delta) < 2) return;
        scroll.current?.scrollTo({ y: Math.max(0, offset.current + delta), animated: true });
      });
    });
  }, []);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onShow = (event: KeyboardEvent) => {
      const top = keyboardTopInWindow(event.endCoordinates.screenY, Platform.OS === 'android' ? StatusBar.currentHeight : 0);
      keyboardTop.current = top;
      frame.current?.measureInWindow((_x, y, _width, height) => {
        if (Platform.OS === 'ios') LayoutAnimation.configureNext(LayoutAnimation.create(event.duration || 250, 'keyboard', 'opacity'));
        setPadding(keyboardOverlap(y + height, top));
      });
      // The page shrinks first, then the field slides up.
      clearTimeout(timer);
      timer = setTimeout(reveal, Platform.OS === 'ios' ? 280 : 80);
    };
    const onHide = () => {
      keyboardTop.current = null;
      clearTimeout(timer);
      setPadding(0);
    };
    const show = Keyboard.addListener(showEvent, onShow);
    const hide = Keyboard.addListener(hideEvent, onHide);
    return () => {
      clearTimeout(timer);
      show.remove();
      hide.remove();
    };
  }, [reveal]);

  const onScroll = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    offset.current = event.nativeEvent.contentOffset.y;
  }, []);

  // A field focused while the keyboard is already up (e.g. the second field on a page).
  const revealSoon = useMemo(() => () => setTimeout(reveal, 60), [reveal]);

  return (
    <RevealContext.Provider value={revealSoon}>
      <View ref={frame} style={[styles.flex, style, { paddingBottom: padding }]} collapsable={false}>
        <ScrollView
          ref={scroll}
          style={styles.flex}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'none'}
          onScroll={onScroll}
          scrollEventThrottle={16}
          onLayout={() => {
            if (keyboardTop.current !== null) reveal();
          }}
          contentContainerStyle={contentContainerStyle}
        >
          {children}
        </ScrollView>
      </View>
    </RevealContext.Provider>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 }
});
