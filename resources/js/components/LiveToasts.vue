<script setup lang="ts">
import UserAvatar from '@/components/project/UserAvatar.vue';
import type { LiveNotification, SharedData } from '@/types';
import { router, usePage } from '@inertiajs/vue3';
import { AtSign, Bell, FolderPlus, MessageSquare, Newspaper, Trash2, UserCheck, X } from 'lucide-vue-next';
import { computed, onUnmounted, ref, watch } from 'vue';

/**
 * Bulles de notification dès que le rafraîchissement automatique les ramène, avec l'avatar du collègue
 * à l'origine et un lien vers l'élément. Chaque notification n'est montrée qu'une fois (mémorisé sur cet appareil).
 * - En haut à droite, 15 secondes : un commentaire (ou une mention dans un commentaire) sur une tâche dont on fait
 *   partie, avec un extrait. Un clic ouvre la tâche, fait défiler jusqu'au commentaire et le met en surbrillance.
 * - En bas à droite, 10 secondes : une mention, une tâche affectée ou supprimée, un ajout à un projet ou à un fil.
 */
const DURATION = 10_000;
const COMMENT_DURATION = 15_000;
const isComment = (n: LiveNotification) => !!n.excerpt;
const duration = (n: LiveNotification) => (isComment(n) ? COMMENT_DURATION : DURATION);
const SEEN_KEY = 'live-notifications-seen';

const page = usePage<SharedData>();
const toasts = ref<LiveNotification[]>([]);
const timers = new Map<string, ReturnType<typeof setTimeout>>();

function loadSeen(): string[] {
    try {
        const saved = JSON.parse(localStorage.getItem(SEEN_KEY) ?? '[]');
        return Array.isArray(saved) ? saved : [];
    } catch {
        return [];
    }
}
let seen = loadSeen();
function remember(id: string) {
    seen = [id, ...seen.filter((s) => s !== id)].slice(0, 100);
    try {
        localStorage.setItem(SEEN_KEY, JSON.stringify(seen));
    } catch {
        // Sans stockage, la bulle peut réapparaître au prochain chargement : sans gravité.
    }
}

function dismiss(id: string) {
    toasts.value = toasts.value.filter((t) => t.id !== id);
    clearTimeout(timers.get(id));
    timers.delete(id);
}

watch(
    () => page.props.liveNotifications,
    (list) => {
        // Les plus anciennes d'abord, pour que la plus récente soit en haut de la pile.
        // La plus récente arrive en bas de la pile, au plus près du coin.
        for (const n of [...(list ?? [])].reverse()) {
            if (seen.includes(n.id) || toasts.value.some((t) => t.id === n.id)) continue;
            remember(n.id);
            // Au plus 4 bulles par coin : la plus ancienne laisse sa place.
            const same = toasts.value.filter((t) => isComment(t) === isComment(n));
            if (same.length >= 4) dismiss(same[0].id);
            toasts.value = [...toasts.value, n];
            timers.set(
                n.id,
                setTimeout(() => dismiss(n.id), duration(n)),
            );
        }
    },
    { immediate: true },
);
onUnmounted(() => timers.forEach(clearTimeout));

/** Les commentaires en haut à droite (le plus récent en haut), le reste en bas à droite (le plus récent en bas). */
const stacks = computed(() => [
    {
        key: 'top',
        class: 'top-16 md:right-6',
        enterFrom: '-translate-y-8 opacity-0',
        items: toasts.value.filter(isComment).reverse(),
    },
    {
        key: 'bottom',
        class: 'bottom-20 md:bottom-6 md:right-6',
        enterFrom: 'translate-y-8 opacity-0',
        items: toasts.value.filter((t) => !isComment(t)),
    },
]);

/** Un clic sur la bulle la ferme et ouvre l'élément concerné (tâche, commentaire, projet, fil). */
function open(n: LiveNotification) {
    dismiss(n.id);
    router.visit(n.url);
}

const ICONS = {
    comment: MessageSquare,
    mention: AtSign,
    assigned: UserCheck,
    project_member: FolderPlus,
    feed_member: Newspaper,
    task_deleted: Trash2,
} as const;
const icon = (n: LiveNotification) => ICONS[n.kind] ?? Bell;
</script>

<template>
    <div
        v-for="stack in stacks"
        :key="stack.key"
        class="pointer-events-none fixed right-4 z-[45] flex w-[calc(100%-2rem)] max-w-sm flex-col items-end gap-2"
        :class="stack.class"
        aria-live="polite"
    >
        <TransitionGroup
            enter-active-class="transition duration-500 ease-out"
            :enter-from-class="stack.enterFrom"
            leave-active-class="transition duration-200 ease-in"
            leave-to-class="translate-x-4 opacity-0"
        >
            <div
                v-for="n in stack.items"
                :key="n.id"
                class="pointer-events-auto relative flex w-full cursor-pointer items-start gap-3 overflow-hidden rounded-2xl border border-app-border bg-background p-3 pr-9 shadow-hover transition hover:border-brand"
                role="link"
                tabindex="0"
                @click="open(n)"
                @keydown.enter="open(n)"
            >
                <span class="relative shrink-0">
                    <UserAvatar v-if="n.actor" :user="n.actor" size="lg" />
                    <span v-else class="flex size-11 items-center justify-center rounded-full bg-brand-tint text-brand-active"
                        ><component :is="icon(n)" class="size-5"
                    /></span>
                    <span
                        v-if="n.actor"
                        class="absolute -bottom-1 -right-1 flex size-5 items-center justify-center rounded-full bg-brand text-white ring-2 ring-background"
                        ><component :is="icon(n)" class="size-3"
                    /></span>
                </span>
                <div class="min-w-0 flex-1">
                    <p class="text-sm font-semibold leading-snug text-ink">{{ n.message }}</p>
                    <p
                        v-if="n.excerpt"
                        class="mt-1.5 line-clamp-3 break-words rounded-lg bg-app-hover px-2.5 py-1.5 text-[13px] leading-snug text-app-strong"
                    >
                        {{ n.excerpt }}
                    </p>
                    <span class="mt-1 inline-block text-sm font-bold text-brand-active">{{
                        n.excerpt ? $t('Voir le commentaire') : $t('Voir')
                    }}</span>
                </div>
                <button
                    type="button"
                    class="absolute right-2 top-2 rounded-md p-1 text-ink-soft hover:bg-app-hover hover:text-ink"
                    :aria-label="$t('Fermer')"
                    @click.stop="dismiss(n.id)"
                    @keydown.enter.stop
                >
                    <X class="size-4" />
                </button>
                <!-- Temps restant avant la fermeture automatique. -->
                <span class="toast-timer absolute bottom-0 left-0 h-0.5 bg-brand" :style="{ animationDuration: `${duration(n)}ms` }" />
            </div>
        </TransitionGroup>
    </div>
</template>

<style scoped>
@keyframes toast-timer {
    from {
        width: 100%;
    }
    to {
        width: 0;
    }
}
.toast-timer {
    animation: toast-timer linear forwards;
}
</style>
