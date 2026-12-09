import { Container, Head, Html, Preview, Tailwind, pixelBasedPreset } from "react-email";

type Props = {
  locale: string;
  brand: string;
  heading: string;
  code: string;
  expiry: string;
  security: string;
};

export function VerificationCodeEmail({ locale, brand, heading, code, expiry, security }: Props) {
  return (
    <Html lang={locale}>
      <Head />
      <Preview>{expiry}</Preview>
      <Tailwind config={{ presets: [pixelBasedPreset] }}>
        <body className="m-0 bg-stone-50 px-4 py-8 font-sans text-stone-950">
          <Container>
            <table role="presentation" width="100%" cellSpacing={0}>
              <tbody>
                <tr>
                  <td className="rounded border border-solid border-stone-200 bg-white px-6 py-8">
                    <p className="m-0 font-serif text-xl leading-tight">{brand}</p>
                    <h1 className="mb-3 mt-7 font-serif text-2xl leading-tight font-normal">
                      {heading}
                    </h1>
                    <p className="m-0 rounded bg-stone-100 px-4 py-3 font-mono text-3xl leading-none tracking-widest">
                      {code}
                    </p>
                    <p className="mb-0 mt-4 text-base leading-relaxed">{expiry}</p>
                    <p className="mb-0 mt-5 text-sm leading-relaxed text-stone-700">{security}</p>
                  </td>
                </tr>
              </tbody>
            </table>
          </Container>
        </body>
      </Tailwind>
    </Html>
  );
}
