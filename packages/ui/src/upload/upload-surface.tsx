import { Button, Input, Text, XStack, YStack } from 'tamagui'
import { FEEDBACK_STATES, TARGET_MIN } from '../foundation/interaction'
import {
  acceptedFormats,
  FILE_NOUNS,
  UPLOAD_LABELS,
  type UploadFile,
  type UploadState,
} from './model'

const states: UploadState[] = ['idle', 'loading', 'success', 'empty', 'error']

export function UploadSurface({
  files,
  state,
  onStateChange,
}: {
  files: UploadFile[]
  state: UploadState
  onStateChange?: (state: UploadState) => void
}) {
  const first = files.find((file) => file.quote !== undefined)

  return (
    <YStack gap="$4" width="100%">
      <YStack
        gap="$2"
        padding="$8"
        minHeight={220}
        backgroundColor="$background"
        borderWidth={1}
        borderColor="$borderColor"
        alignItems="center"
        justifyContent="center"
      >
        <Text fontSize={16} fontWeight="600">
          Drop files here
        </Text>
        <Text fontSize={12} color="$colorMuted">
          {acceptedFormats}
        </Text>
        <XStack gap="$2" marginTop="$4" flexWrap="wrap" justifyContent="center">
          <Input
            aria-label="Source path"
            placeholder="Paste a path"
            minHeight={TARGET_MIN}
            flex={1}
          />
          <Button minHeight={TARGET_MIN} backgroundColor="$action" color="white">
            Add source
          </Button>
        </XStack>
      </YStack>

      <YStack
        backgroundColor="$background"
        borderWidth={1}
        borderColor="$borderColor"
      >
        {files.map((file) => (
          <XStack
            key={file.id}
            minHeight="$control"
            paddingHorizontal="$4"
            alignItems="center"
            gap="$4"
            borderBottomWidth={1}
            borderColor="$borderColor"
          >
            <Text fontSize={12} color="$colorMuted">
              {FILE_NOUNS[file.kind]}
            </Text>
            <YStack flex={1}>
              <Text fontSize={14}>{file.name}</Text>
              <Text fontSize={12} color="$colorMuted">
                {file.detail}
              </Text>
            </YStack>
            <Text
              fontSize={12}
              color={
                file.state === 'success'
                  ? '$verified'
                  : file.state === 'error'
                    ? '$error'
                    : '$colorMuted'
              }
            >
              {UPLOAD_LABELS[file.state]}
            </Text>
          </XStack>
        ))}
      </YStack>

      <YStack
        padding="$8"
        backgroundColor="$background"
        borderWidth={1}
        borderColor="$borderColor"
        gap="$4"
        flexDirection="column"
      >
        <YStack flex={2} gap="$2">
          <Text fontSize={12} fontWeight="600" color="$colorMuted">
            Evidence
          </Text>
          {first?.quote ? (
            <>
              <Text fontSize={16} lineHeight={24}>
                “{first.quote}”
              </Text>
              <Text fontSize={12} color="$colorMuted" fontFamily="$mono">
                {first.name} · {first.pointer} · {first.version} · captured{' '}
                {first.capturedAt}
              </Text>
            </>
          ) : null}
          <Text
            fontSize={12}
            color={state === 'error' ? '$error' : '$colorMuted'}
            role="status"
          >
            {UPLOAD_LABELS[state]}
          </Text>
        </YStack>
        <YStack flex={1} gap="$2">
          <Text fontSize={12} fontWeight="600" color="$colorMuted">
            State
          </Text>
          {states.map((value) => (
            <Button
              key={value}
              minHeight={32}
              paddingHorizontal="$2"
              onPress={() => onStateChange?.(value)}
              backgroundColor={value === state ? '$highlight' : '$background'}
            >
              {UPLOAD_LABELS[value]}
            </Button>
          ))}
          <Text fontSize={12} color="$colorMuted">
            {FEEDBACK_STATES.idle.announcement} · {files.length} sources
          </Text>
        </YStack>
      </YStack>
    </YStack>
  )
}
