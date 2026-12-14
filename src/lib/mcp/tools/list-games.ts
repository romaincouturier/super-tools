import { defineTool } from '@lovable.dev/mcp-js';
import { z } from 'zod';
import { dropshippingClient, result } from '../supabase';
import { GAME_CATALOG_FIELDS, GAME_PRICE_FIELDS, selectCatalogPrice, type GameCatalogRow, type GamePriceOptionRow } from '../game-quote-shared';

type GameSheetRow = GameCatalogRow & { pitch: string | null; cover_url: string | null; photo_paths: string[] | null };
const isStoredPath = (value: string | null) => !!value && !/^https?:\/\//i.test(value);

export default defineTool({
  name: 'list_games',
  title: 'List game catalog',
  description: 'Lists games with id, title, default catalog price HT, stock, per-unit shipping fee HT and weight. Includes sale/rental price options so create_game_quote can use the right game_id and price_option_id. Also returns pitch, photo_count and has_cover: the photos an author uploaded in the onboarding form are attached to the game. Pass include_photos=true to get temporary links (1 hour) to the cover and every photo; photo_count=0 is the only case meaning the game has no photo.',
  inputSchema: {
    search: z.string().trim().max(120).optional().describe('Optional case-insensitive title filter'),
    include_inactive: z.boolean().default(false),
    include_photos: z.boolean().default(false).describe('Return temporary signed links (1 hour) to the cover and photos of each game'),
    limit: z.number().int().min(1).max(200).default(100),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ search, include_inactive, include_photos, limit }, ctx) => {
    const db = await dropshippingClient(ctx);
    let query = db.from('games').select(`${GAME_CATALOG_FIELDS},pitch,cover_url,photo_paths`).order('title').limit(limit);
    if (!include_inactive) query = query.eq('status', 'active');
    if (search) query = query.ilike('title', `%${search.replace(/[%,]/g, '')}%`);
    const { data, error } = await query;
    if (error) throw error;
    const games = (data ?? []) as unknown as GameSheetRow[];
    const ids = games.map((game) => game.id);
    const { data: optionData, error: optionError } = ids.length
      ? await db.from('game_price_options').select(GAME_PRICE_FIELDS).in('game_id', ids).order('display_order')
      : { data: [], error: null };
    if (optionError) throw optionError;
    const options = (optionData ?? []) as GamePriceOptionRow[];
    const links = new Map<string, string>();
    const paths = include_photos ? [...new Set(games.flatMap((game) => [...(game.photo_paths ?? []), ...(isStoredPath(game.cover_url) ? [game.cover_url as string] : [])]))] : [];
    if (paths.length) {
      const { data: signed, error: signError } = await db.storage.from('author-onboarding').createSignedUrls(paths, 3600);
      if (signError) throw signError;
      for (const item of signed ?? []) if (item.path && item.signedUrl) links.set(item.path, item.signedUrl);
    }
    const link = (path: string | null) => (path ? (isStoredPath(path) ? links.get(path) ?? null : path) : null);
    return result(games.map((game) => {
      const gameOptions = options.filter((option) => option.game_id === game.id);
      const catalog = selectCatalogPrice(game, gameOptions);
      return {
        id: game.id,
        title: game.title,
        status: game.status,
        price_ht: catalog.price,
        price_option_id: catalog.option?.id ?? null,
        price_ambiguous: catalog.ambiguous,
        stock: game.current_stock ?? game.stock,
        shipping_fee_ht: game.shipping_fee == null ? null : Number(game.shipping_fee),
        weight_g: game.weight_g,
        pitch: game.pitch,
        photo_count: (game.photo_paths ?? []).length,
        has_cover: !!game.cover_url,
        ...(include_photos ? { cover_url: link(game.cover_url), photos: (game.photo_paths ?? []).map(link).filter(Boolean) } : {}),
        price_options: gameOptions.map((option) => ({
          id: option.id,
          offer_type: option.offer_type,
          label: option.label,
          price_ht: Number(option.prix),
        })),
      };
    }));
  },
});
