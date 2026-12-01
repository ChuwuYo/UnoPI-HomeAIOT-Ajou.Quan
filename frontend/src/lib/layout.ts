/**
 * 外壳框（全站唯一）：顶栏与五视图主区共用同一份左右留白。
 *
 * 宽度由 index.css 的 `@theme { --container-shell }` 提供（max-w-shell），
 * gutter 按屏宽递进；此前 1280px 上限 + px-6，1920 屏只剩 1232px 内容宽、两侧各空约 196px。
 */
export const SHELL_FRAME =
	"mx-auto w-full max-w-shell px-5 sm:px-6 lg:px-8 2xl:px-12";
