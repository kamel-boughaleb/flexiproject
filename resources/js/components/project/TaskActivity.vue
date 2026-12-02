<script setup lang="ts">
import SegmentedControl from '@/components/design/SegmentedControl.vue';
import RichContent from '@/components/editor/RichContent.vue';
import { dateTime } from '@/lib/labels';
import type { TaskDetail } from '@/types';
import { router } from '@inertiajs/vue3';
import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue';
import UserAvatar from './UserAvatar.vue';

/**
 * Fil d'activité. « Commentaires » : les commentaires, avec dans l'ordre chronologique les modifications
 * qui comptent (dates, priorité, responsable, fichier ajouté). « Historique » : tout l'historique.
 */
const props = defineProps<{ task: TaskDetail }>();

type Filter = 'comments' | 'history';
const filter = ref<Filter>('comments');

/** Modifications montrées avec les commentaires (même liste que Activity::NOTABLE_FIELDS côté serveur). */
const NOTABLE = ['start_date', 'due_date', 'priority', 'assignee_id', 'attachments'];

const items = computed(() => {
    const events = props.task.activities.map((a) => ({ kind: 'event' as const, key: `a${a.id}`, at: a.created_at, event: a }));
    if (filter.value === 'history') return events.sort((a, b) => a.at.localeCompare(b.at));
    const comments = props.task.comments.map((c) => ({ kind: 'comment' as const, key: `c${c.id}`, at: c.created_at, comment: c }));
    const changes = events.filter((e) => e.event.fields?.some((f) => NOTABLE.includes(f)));
    return [...comments, ...changes].sort((a, b) => a.at.localeCompare(b.at));
});

/**
 * Lien vers un commentaire précis (bulle de notification, « ?comment=ID ») : on fait défiler jusqu'à lui
 * et on le met en surbrillance une seconde, puis on retire le paramètre de l'adresse.
 */
const HIGHLIGHT_MS = 1000;
const highlighted = ref<number | null>(null);
let highlightTimer: ReturnType<typeof setTimeout> | undefined;

async function focusLinkedComment() {
    const url = new URL(window.location.href);
    const id = Number(url.searchParams.get('comment'));
    if (!id || !props.task.comments.some((c) => c.id === id)) return;
    url.searchParams.delete('comment');
    window.history.replaceState(window.history.state, '', url);

    filter.value = 'comments';
    await nextTick();
    const el = document.getElementById(`comment-${id}`);
    if (!el) return;
    const smooth = !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({ block: 'center', behavior: smooth ? 'smooth' : 'auto' });
    highlighted.value = id;
    clearTimeout(highlightTimer);
    highlightTimer = setTimeout(() => (highlighted.value = null), HIGHLIGHT_MS);
}

// Au montage de la fiche, et après chaque visite (la fiche peut déjà être ouverte quand on clique sur la bulle).
let stopListening: (() => void) | undefined;
onMounted(() => {
    focusLinkedComment();
    stopListening = router.on('navigate', () => setTimeout(focusLinkedComment));
});
onUnmounted(() => {
    stopListening?.();
    clearTimeout(highlightTimer);
});
</script>

<template>
    <section aria-labelledby="activity-title">
        <div class="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 id="activity-title" class="text-base font-bold">{{ $t('Activité') }}</h3>
            <SegmentedControl
                v-model="filter"
                :label="$t(`Filtrer l'activité`)"
                size="sm"
                :options="[
                    { value: 'comments', label: $t('Commentaires'), count: task.comments.length },
                    { value: 'history', label: $t('Historique') },
                ]"
            />
        </div>
        <ol class="space-y-3">
            <li v-for="item in items" :key="item.key" v-live="item.kind === 'comment' ? item.comment : item.key" class="rounded-lg">
                <div v-if="item.kind === 'comment'" :id="`comment-${item.comment.id}`" class="flex scroll-my-6 gap-2.5">
                    <UserAvatar :user="item.comment.user" size="md" />
                    <div class="min-w-0 flex-1">
                        <div class="mb-1 text-xs text-ink-soft">
                            <strong class="text-[13px] text-ink">{{ item.comment.user.name }}</strong> · {{ dateTime(item.comment.created_at) }}
                        </div>
                        <div
                            class="rounded-2xl rounded-tl-md px-3.5 py-2.5 transition-[background-color,box-shadow] duration-300"
                            :class="highlighted === item.comment.id ? 'bg-brand-tint ring-2 ring-brand' : 'bg-app-hover'"
                        >
                            <RichContent :html="item.comment.body" />
                        </div>
                    </div>
                </div>
                <div v-else class="flex items-baseline gap-2.5 pl-3 text-xs text-ink-soft">
                    <span class="size-2 shrink-0 translate-y-[-1px] rounded-full bg-ink-medium" aria-hidden="true" />
                    <span>
                        <strong v-if="item.event.user" class="text-app-strong">{{ item.event.user.name }}</strong
                        ><strong v-else class="text-app-strong">{{ $t('Règle automatique') }}</strong> {{ item.event.message }} ·
                        {{ dateTime(item.event.created_at) }}
                    </span>
                </div>
            </li>
            <li v-if="!items.length" class="text-sm text-ink-soft">
                {{ filter === 'history' ? $t('Aucun historique pour le moment.') : $t('Aucun commentaire pour le moment.') }}
            </li>
        </ol>
    </section>
</template>
