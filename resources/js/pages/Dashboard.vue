<script setup lang="ts">
import UnreadBadge from '@/components/UnreadBadge.vue';
import ProjectAvatar from '@/components/project/ProjectAvatar.vue';
import UserAvatar from '@/components/project/UserAvatar.vue';
import AppLayout from '@/layouts/AppLayout.vue';
import { tc } from '@/lib/i18n';
import { dateTime, dueLabel } from '@/lib/labels';
import type { FeedBadge, MiniUser, ProjectBadge, SharedData } from '@/types';
import { Head, Link, usePage } from '@inertiajs/vue3';
import { AlertTriangle, AtSign, Newspaper, Paperclip } from 'lucide-vue-next';
import { computed, onMounted, onUnmounted, ref } from 'vue';

type LatestPost = {
    id: number;
    title: string;
    published_on: string;
    excerpt: string;
    attachments_count: number;
    feed: FeedBadge;
    user: MiniUser | null;
};
type TaskRow = {
    id: number;
    title: string;
    due_date: string | null;
    overdue: boolean;
    urgent: boolean;
    url: string;
    project: ProjectBadge;
    unread?: number;
    updated_at?: string | null;
};
type Mention = {
    id: number;
    excerpt: string;
    created_at: string;
    user: MiniUser | null;
    task: { id: number; title: string; url: string };
    project: ProjectBadge;
};

const props = defineProps<{
    posts: LatestPost[];
    alertTasks: TaskRow[];
    mentions: Mention[];
    /** Première ouverture de l'accueil de la journée : animation d'accueil. */
    intro: boolean;
    /** Chiffres du résumé animé (seulement avec l'animation). */
    recap: { overdue: number; comments: number; posts: number } | null;
}>();

const user = usePage<SharedData>().props.auth.user;
const firstName = user.name.split(' ')[0];

/*
 * Animation d'accueil :
 *  1. « Hello X ! » apparaît au centre de l'écran, puis s'efface ;
 *  2. s'il y a quelque chose à signaler (tâches en retard, nouveaux commentaires, nouvelles actualités),
 *     un résumé s'affiche avec des chiffres qui défilent, reste 3 secondes, puis laisse place à l'accueil ;
 *     sinon, l'accueil s'affiche directement. Un clic passe l'animation.
 */
type Phase = 'hello' | 'recap' | 'done';
const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
const phase = ref<Phase>(props.intro && !reduceMotion ? 'hello' : 'done');
const helloShown = ref(false);
const timers: ReturnType<typeof setTimeout>[] = [];
const later = (ms: number, fn: () => void) => timers.push(setTimeout(fn, ms));

/** Lignes du résumé : seulement ce qui n'est pas à zéro. */
const recapLines = computed(() =>
    [
        { key: 'overdue', count: props.recap?.overdue ?? 0, label: (n: number) => tc('tâche en retard|tâches en retard', n) },
        { key: 'comments', count: props.recap?.comments ?? 0, label: (n: number) => tc('commentaire sur des tâches|commentaires sur des tâches', n) },
        { key: 'posts', count: props.recap?.posts ?? 0, label: (n: number) => tc('nouvelle actualité|nouvelles actualités', n) },
    ].filter((l) => l.count > 0),
);

/** Chiffres affichés pendant le défilement (0 → valeur réelle, très vite). */
const shown = ref<Record<string, number>>({});
const COUNT_MS = 900;
function countUp() {
    const start = performance.now();
    const step = (now: number) => {
        const p = Math.min(1, (now - start) / COUNT_MS);
        const eased = 1 - Math.pow(1 - p, 3);
        shown.value = Object.fromEntries(recapLines.value.map((l) => [l.key, Math.round(l.count * eased)]));
        if (p < 1 && phase.value === 'recap') requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
}

function finishIntro() {
    if (phase.value === 'done') return;
    timers.forEach(clearTimeout);
    phase.value = 'done';
}

onMounted(() => {
    if (phase.value === 'done') return;
    // « Hello » : apparition 0,5 s, affiché 1 s en tout, puis s'efface en 0,4 s.
    helloShown.value = true;
    later(1000, () => (helloShown.value = false));
    later(1400, () => {
        if (!recapLines.value.length) return finishIntro();
        phase.value = 'recap';
        countUp();
        // Défilement des chiffres, puis 3 s à l'écran.
        later(COUNT_MS + 3000, finishIntro);
    });
});
onUnmounted(() => timers.forEach(clearTimeout));

/** Délai d'apparition de chaque bloc de l'accueil. */
const enter = (i: number) => ({ animationDelay: `${i * 120}ms` });
</script>

<template>
    <Head :title="$t('Accueil')" />
    <AppLayout>
        <div class="w-full max-w-6xl p-6">
            <h1 class="w-fit text-2xl font-semibold" :class="{ invisible: phase !== 'done' }">
                {{ $t('Hello :name !', { name: firstName }) }}
            </h1>

            <div v-if="phase === 'done'" class="mt-6 grid gap-6 lg:grid-cols-2">
                <!-- Tâches en retard ou urgentes (échéance d'ici 2 jours ouvrés). -->
                <section
                    class="dash-in rounded-2xl border border-app-border p-4 lg:col-span-2"
                    :style="enter(0)"
                    :class="alertTasks.length ? 'bg-brand-tint/40 border-brand' : ''"
                >
                    <h2 class="flex items-center gap-2 font-bold">
                        <AlertTriangle class="size-4" :class="alertTasks.length ? 'text-brand-active' : 'text-ink-soft'" />
                        {{ $t('Tâches en retard ou urgentes') }}
                    </h2>
                    <ul v-if="alertTasks.length" class="mt-3 divide-y divide-app-border">
                        <li v-for="t in alertTasks" :key="t.id" v-live="t">
                            <Link :href="t.url" class="flex items-center gap-3 py-2 hover:opacity-80">
                                <AlertTriangle class="size-4 shrink-0 text-brand-active" />
                                <span class="min-w-0 truncate font-semibold">{{ t.title }}</span>
                                <UnreadBadge :count="t.unread" />
                                <span class="flex-1" />
                                <span class="hidden min-w-0 items-center gap-1.5 truncate text-xs text-ink-soft sm:flex">
                                    <ProjectAvatar :project="t.project" size="xs" />{{ t.project.name }}
                                </span>
                                <span
                                    class="shrink-0 rounded-full px-2 py-0.5 text-xs font-bold"
                                    :class="t.overdue ? 'bg-brand text-white' : 'bg-warning-tint text-warning-text'"
                                >
                                    {{ t.overdue ? $t('En retard') : $t('Urgent') }} · {{ dueLabel(t.due_date) }}
                                </span>
                            </Link>
                        </li>
                    </ul>
                    <p v-else class="mt-2 text-sm text-ink-soft">{{ $t('Aucune tâche en retard ou urgente. Bravo !') }}</p>
                </section>

                <!-- Dernières actualités (moins de 5 jours ouvrés). -->
                <section class="dash-in rounded-2xl border border-app-border p-4" :style="enter(1)">
                    <div class="flex items-center gap-3">
                        <h2 class="flex items-center gap-2 font-bold"><Newspaper class="size-4 text-ink-soft" />{{ $t('Dernières actualités') }}</h2>
                        <Link :href="route('feeds.index')" class="ml-auto text-sm font-semibold text-ink-soft hover:text-ink">{{
                            $t('Tous les fils')
                        }}</Link>
                    </div>
                    <ul v-if="posts.length" class="mt-3 divide-y divide-app-border">
                        <li v-for="n in posts" :key="n.id" v-live="n" class="rounded-lg">
                            <Link :href="route('posts.show', [n.feed.id, n.id])" class="block py-2.5 hover:opacity-80">
                                <div class="flex items-center gap-2 text-xs font-bold uppercase tracking-wide" :style="{ color: n.feed.color }">
                                    <ProjectAvatar :project="n.feed" size="xs" />
                                    <span class="truncate">{{ n.feed.name }}</span>
                                    <span class="ml-auto shrink-0 font-semibold normal-case tracking-normal text-ink-soft">{{
                                        dueLabel(n.published_on)
                                    }}</span>
                                </div>
                                <h3 class="mt-1 font-semibold">{{ n.title }}</h3>
                                <p v-if="n.excerpt" class="mt-0.5 line-clamp-2 text-sm text-muted-foreground">{{ n.excerpt }}</p>
                                <div class="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                                    <UserAvatar v-if="n.user" :user="n.user" size="xs" />
                                    <span class="truncate">{{ n.user?.name }}</span>
                                    <span v-if="n.attachments_count" class="flex items-center gap-0.5"
                                        ><Paperclip class="size-3" />{{ n.attachments_count }}</span
                                    >
                                </div>
                            </Link>
                        </li>
                    </ul>
                    <p v-else class="mt-2 text-sm text-ink-soft">{{ $t('Aucune actualité ces 5 derniers jours ouvrés.') }}</p>
                </section>

                <!-- Commentaires de collègues qui mentionnent l'utilisateur (moins de 48 h ouvrées). -->
                <section class="dash-in rounded-2xl border border-app-border p-4" :style="enter(2)">
                    <h2 class="flex items-center gap-2 font-bold"><AtSign class="size-4 text-ink-soft" />{{ $t('On parle de vous') }}</h2>
                    <ul v-if="mentions.length" class="mt-3 divide-y divide-app-border">
                        <li v-for="m in mentions" :key="m.id" v-live="m" class="rounded-lg">
                            <Link :href="m.task.url" class="flex gap-3 py-2.5 hover:opacity-80">
                                <UserAvatar v-if="m.user" :user="m.user" size="md" />
                                <div class="min-w-0 flex-1">
                                    <p class="text-sm">
                                        <span class="font-bold">{{ m.user?.name }}</span>
                                        <span class="text-ink-soft"> · {{ m.task.title }}</span>
                                    </p>
                                    <p class="line-clamp-2 text-sm text-muted-foreground">{{ m.excerpt }}</p>
                                    <p class="mt-0.5 flex items-center gap-1.5 text-xs text-ink-soft">
                                        <ProjectAvatar :project="m.project" size="xs" />{{ m.project.name }} · {{ dateTime(m.created_at) }}
                                    </p>
                                </div>
                            </Link>
                        </li>
                    </ul>
                    <p v-else class="mt-2 text-sm text-ink-soft">{{ $t('Aucune mention ces dernières 48 h.') }}</p>
                </section>
            </div>
        </div>

        <!-- Animation du matin (première ouverture de la journée) ; un clic la passe. -->
        <Transition leave-active-class="transition-opacity duration-500" leave-to-class="opacity-0">
            <div v-if="phase !== 'done'" class="fixed inset-0 z-50 cursor-pointer bg-background" @click="finishIntro">
                <Transition
                    enter-active-class="transition duration-500 ease-out"
                    enter-from-class="scale-90 opacity-0"
                    leave-active-class="transition duration-400 ease-in"
                    leave-to-class="scale-105 opacity-0"
                >
                    <div v-if="helloShown" class="pointer-events-none flex h-full items-center justify-center p-8">
                        <h1 class="text-center text-5xl font-semibold">{{ $t('Hello :name !', { name: firstName }) }}</h1>
                    </div>
                </Transition>
                <Transition enter-active-class="transition duration-500 ease-out" enter-from-class="translate-y-4 opacity-0">
                    <div v-if="phase === 'recap'" class="absolute inset-0 flex items-center justify-center p-8">
                        <div class="text-left">
                            <p class="text-2xl font-semibold text-ink-soft sm:text-3xl">{{ $t("Aujourd'hui tu as :") }}</p>
                            <ul class="mt-5 space-y-3">
                                <li
                                    v-for="l in recapLines"
                                    :key="l.key"
                                    class="flex items-baseline gap-4 text-2xl font-semibold text-ink sm:text-3xl"
                                >
                                    <span class="min-w-[2ch] text-right text-5xl font-bold tabular-nums text-brand-active sm:text-6xl">{{
                                        shown[l.key] ?? 0
                                    }}</span>
                                    <span>{{ l.label(l.count) }}</span>
                                </li>
                            </ul>
                            <p class="mt-8 text-sm text-ink-soft">{{ $t('Cliquez pour continuer') }}</p>
                        </div>
                    </div>
                </Transition>
            </div>
        </Transition>
    </AppLayout>
</template>
