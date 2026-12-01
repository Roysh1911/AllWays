import { HStack, Image, Spacer, Text, VStack, ZStack } from '@expo/ui/swift-ui';
import {
  aspectRatio,
  clipped,
  clipShape,
  containerBackground,
  font,
  foregroundStyle,
  containerRelativeFrame,
  lineLimit,
  minimumScaleFactor,
  opacity,
  padding,
  resizable,
} from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';
import { EMPTY_WIDGET, plistSafe, type PartnerWidgetProps } from '../lib/widgetProps';

// Runs in the widget's isolated runtime: no hooks, no imports at call time,
// so every constant lives inside the function. Colours mirror theme.ts.
// The layout is stored by the app at runtime, so it can change by OTA update.
const PartnerWidget = (props: PartnerWidgetProps, env: WidgetEnvironment) => {
  'widget';
  const accent = '#D9485F';
  const ink = '#2B2725';
  const muted = '#8C847C';
  const card = '#FBF7F2';
  const lockScreen = env.widgetFamily === 'accessoryRectangular';
  const medium = env.widgetFamily === 'systemMedium';
  const mine = props.poopMine || 0;
  const theirs = props.poopTheirs || 0;
  const meFace = mine === theirs ? '💩' : mine > theirs ? '💩👑' : '💩😅';
  const themFace = mine === theirs ? '💩' : theirs > mine ? '💩👑' : '💩😅';
  // Always shown, even at 0 : 0 (a new day starts at midnight with both at zero).
  const showPoops = true;

  const hasDistance = !!props.distance;
  const hasUpdate = !!props.updatedAt && props.updatedAt > 0;
  const headline = !hasDistance ? '' : props.nearby ? 'ממש לידך' : props.distance;
  const status = props.paused ? 'השיתוף מושהה' : !hasDistance ? 'עוד לא התקבל מיקום' : props.place || '';

  if (lockScreen) {
    return (
      <VStack alignment="leading" spacing={1}>
        <Text modifiers={[font({ textStyle: 'headline' }), lineLimit(1)]}>{`${props.emoji || '❤️'} ${props.name || ''}`}</Text>
        <Text modifiers={[font({ size: 17, weight: 'bold' }), lineLimit(1), minimumScaleFactor(0.6)]}>
          {headline || status || ''}
        </Text>
        {hasUpdate && !props.paused && (
          <Text modifiers={[font({ textStyle: 'caption2' }), lineLimit(1)]}>
            <Text>{'לפני '}</Text>
            <Text date={new Date(props.updatedAt)} dateStyle="relative" />
          </Text>
        )}
      </VStack>
    );
  }

  const photo = !!props.photo;
  // With a photo the text needs a little inset from the photo's edge, so everything is a bit tighter.
  const body = (
    <VStack
      alignment="leading"
      spacing={photo ? 2 : 4}
      modifiers={
        photo
          ? [padding({ all: 8 }), containerRelativeFrame({ axes: 'both', alignment: 'topLeading' })]
          : [padding({ all: 2 }), containerBackground(card, 'widget')]
      }
    >
      <HStack spacing={4}>
        <Text modifiers={[font({ size: 15 })]}>{props.emoji || '❤️'}</Text>
        <Text modifiers={[font({ size: 15, weight: 'semibold' }), foregroundStyle(accent), lineLimit(1)]}>
          {props.name || ''}
        </Text>
      </HStack>
      <Spacer />
      {headline !== '' && (
        <Text
          modifiers={[
            font({ size: props.nearby ? (photo ? 19 : 22) : photo ? 24 : 28, weight: 'heavy', design: 'rounded' }),
            foregroundStyle(ink),
            lineLimit(1),
            minimumScaleFactor(0.5),
          ]}
        >
          {headline}
        </Text>
      )}
      {status ? (
        <Text modifiers={[font({ textStyle: 'caption' }), foregroundStyle(ink), lineLimit(1)]}>{status}</Text>
      ) : null}
      {hasUpdate && !props.paused && (
        <Text modifiers={[font({ textStyle: 'caption2' }), foregroundStyle(muted), lineLimit(1)]}>
          <Text>{'עודכן לפני '}</Text>
          <Text date={new Date(props.updatedAt)} dateStyle="relative" />
        </Text>
      )}
      {showPoops && medium && (
        <HStack spacing={10}>
          <Text modifiers={[font({ size: 13, weight: 'semibold' }), foregroundStyle(ink)]}>{`${meFace} ${mine}`}</Text>
          <Text modifiers={[font({ size: 13 }), foregroundStyle(muted)]}>:</Text>
          <Text modifiers={[font({ size: 13, weight: 'semibold' }), foregroundStyle(ink)]}>{`${themFace} ${theirs}`}</Text>
        </HStack>
      )}
      {showPoops && !medium && (
        <Text modifiers={[font({ size: 11 }), foregroundStyle(muted), lineLimit(1)]}>{`💩 ${mine} : ${theirs}`}</Text>
      )}
    </VStack>
  );

  if (!photo) return body;

  // Our photo behind the text, faded into the card colour so the text stays readable.
  return (
    <ZStack modifiers={[containerBackground(card, 'widget')]}>
      <Image
        uiImage={props.photo}
        modifiers={[
          resizable(),
          aspectRatio({ contentMode: 'fill' }),
          // Exactly the widget's size: a filled image must not grow the stack and push text off-screen.
          containerRelativeFrame({ axes: 'both' }),
          clipped(),
          clipShape('roundedRectangle', 16),
          opacity(0.42),
        ]}
      />
      {body}
    </ZStack>
  );
};

export default createWidget('PartnerWidget', PartnerWidget, plistSafe(EMPTY_WIDGET));
