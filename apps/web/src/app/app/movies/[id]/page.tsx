import { notFound } from "next/navigation";
import { Badge, Box, Container, Flex, Heading, Text } from "@radix-ui/themes";
import { mayCallProvider } from "@/lib/account-limits";
import { ensureMovieIngested } from "@/lib/metadata/ingest";
import { createClient } from "@/lib/supabase/server";
import { signedInUserId } from "@/lib/supabase/user";
import { Backdrop } from "@/components/Backdrop";
import { FadeIn } from "@/components/FadeIn";
import { Overview } from "@/components/Overview";
import { Poster } from "@/components/Poster";
import { RatingSelect } from "@/components/tracking/RatingSelect";
import { SeenToggleButton } from "@/components/tracking/SeenToggleButton";
import { formatDate, formatRuntime } from "@/lib/format";

export default async function MoviePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const movieId = Number(id);
  if (!Number.isInteger(movieId)) notFound();

  await ensureMovieIngested(movieId, () =>
    mayCallProvider("title", signedInUserId)
  );

  const supabase = await createClient();
  const path = `/app/movies/${movieId}`;

  const [{ data: movie }, { data: watch }, { data: rating }] = await Promise.all([
    supabase.from("movies").select("*").eq("id", movieId).maybeSingle(),
    supabase
      .from("watches")
      .select("id")
      .eq("entity_type", "movie")
      .eq("entity_id", movieId)
      .maybeSingle(),
    supabase
      .from("ratings")
      .select("score")
      .eq("entity_type", "movie")
      .eq("entity_id", movieId)
      .maybeSingle(),
  ]);

  if (!movie) notFound();

  return (
    <FadeIn>
      {movie.backdrop_url && <Backdrop url={movie.backdrop_url} alt={movie.name} />}
      <Container size="3" px="4" position="relative">
        <Flex gap="5" align="start" wrap="wrap" position="relative">
          <Box display={movie.backdrop_url ? { initial: "none", sm: "block" } : undefined}>
            <Poster url={movie.poster_url} alt={movie.name} width={160} />
          </Box>
        <Flex direction="column" gap="3" style={{ flex: "1 1 320px" }}>
          <Box>
            <Heading size="7">{movie.name}</Heading>
            <Flex align="center" gap="2" mt="1" wrap="wrap">
              <Text size="2" color="gray">
                {formatDate(movie.released)}
              </Text>
              {movie.runtime_min && (
                <Text size="2" color="gray">
                  {formatRuntime(movie.runtime_min)}
                </Text>
              )}
              {movie.genres.map((genre) => (
                <Badge key={genre} variant="soft" color="amber">
                  {genre}
                </Badge>
              ))}
            </Flex>
          </Box>

          {movie.overview && <Overview text={movie.overview} />}

          <Flex gap="3" align="center" wrap="wrap">
            <SeenToggleButton entityId={movieId} seen={watch !== null} revalidate={path} />
            <RatingSelect
              entityType="movie"
              entityId={movieId}
              score={rating?.score ?? null}
              revalidate={path}
            />
          </Flex>
          </Flex>
        </Flex>
      </Container>
    </FadeIn>
  );
}
