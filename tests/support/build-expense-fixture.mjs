import { build } from 'rolldown';

// The isolated test servers expose only /entry.js. Keep deferred panels in
// that file while still exercising the components' asynchronous load paths.
// The full Next.js browser journeys exercise production chunk delivery.
export async function buildExpenseFixture(input, file) {
  await build({
    input,
    platform: 'browser',
    transform: { jsx: 'react-jsx' },
    output: { file, format: 'esm', codeSplitting: false },
  });
}
