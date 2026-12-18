import TxOpenGraphImage, {
  alt,
  contentType,
  size,
} from "@/app/[chain]/[hash]/opengraph-image";

export const dynamic = "force-dynamic";
export { alt, contentType, size };

export default async function Image({
  params,
}: {
  params: Promise<{ chain: string }>;
}) {
  const { chain: hash } = await params;
  return TxOpenGraphImage({
    params: Promise.resolve({ chain: "ethereum", hash }),
  });
}
