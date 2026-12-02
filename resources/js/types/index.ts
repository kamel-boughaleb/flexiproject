import type { LucideIcon } from 'lucide-vue-next';

export interface Auth {
    user: User;
}

export interface BreadcrumbItem {
    title: string;
    href: string;
}

export interface NavItem {
    title: string;
    href: string;
    icon?: LucideIcon;
    isActive?: boolean;
}

export interface SharedData {
    name: string;
    locale: 'fr' | 'en';
    locales: Record<string, string>;
    auth: Auth;
    sidebarProjects: SidebarProject[];
    sidebarFeeds: FeedBadge[];
    projectColors: string[];
    liveNotifications: LiveNotification[];
    unreadNotifications: number;
    flash?: { error?: string | null; success?: string | null };
    ziggy: {
        location: string;
        url: string;
        port: null | number;
        defaults: Record<string, unknown>;
        routes: Record<string, string>;
    };
}

export interface User {
    id: number;
    name: string;
    email: string;
    avatar?: string | null;
    color: string;
    locale?: string | null;
    is_admin: boolean;
    email_verified_at: string | null;
    created_at: string;
    updated_at: string;
}

export type BreadcrumbItemType = BreadcrumbItem;

export type SidebarProject = ProjectBadge & {
    unread?: number;
    tasks_max_updated_at?: string | null;
    /** Épinglé en haut du menu. */
    pinned?: boolean;
};

export interface MiniUser {
    id: number;
    name: string;
    color: string;
    avatar?: string | null;
}

export interface Member extends MiniUser {
    email: string;
    role: 'admin' | 'editor' | 'viewer';
    pending?: boolean;
    deactivated?: boolean;
}

/** Avatar d'un projet : image envoyée, sinon emoji, sinon pastille de couleur avec l'initiale. */
export interface ProjectBadge {
    id: number;
    name: string;
    color: string;
    icon?: string | null;
    image?: string | null;
    /** En cours, non commencé (date de début à venir) ou terminé. */
    status?: ProjectStatus;
}

export type ProjectStatus = 'active' | 'upcoming' | 'done';

export interface Project extends ProjectBadge {
    description: string | null;
    start_date: string | null;
    end_date: string | null;
    completed_at?: string | null;
}

export interface Section {
    id: number;
    name: string;
    position: number;
}

export type Priority = 'none' | 'low' | 'medium' | 'high';

export interface Task {
    id: number;
    project_id: number;
    section_id: number;
    parent_id: number | null;
    assignee_id: number | null;
    title: string;
    description: string | null;
    start_date: string | null;
    due_date: string | null;
    priority: Priority;
    completed: boolean;
    position: number;
    assignee?: MiniUser | null;
    completed_at?: string | null;
    created_at?: string;
    updated_at?: string;
    subtasks_count?: number;
    subtasks_done_count?: number;
    comments_count?: number;
    attachments_count?: number;
    /** Nouveautés (commentaires, modifications) pas encore vues par l'utilisateur : bulle « +N ». */
    unread?: number | null;
    /** Pièce jointe affichée en couverture de la carte (dernière image, sinon dernier fichier). */
    cover?: TaskCover | null;
}

export type TaskCover = Pick<Attachment, 'id' | 'name' | 'kind' | 'extension'>;

export interface Comment {
    id: number;
    body: string;
    created_at: string;
    user: MiniUser;
}

export type AttachmentKind = 'image' | 'video' | 'audio' | 'pdf' | 'text' | 'other';

export interface Attachment {
    id: number;
    user_id: number | null;
    name: string;
    mime: string | null;
    size: number;
    kind: AttachmentKind;
    extension: string;
    created_at: string;
    user: { id: number; name: string } | null;
}

export interface Activity {
    id: number;
    message: string;
    created_at: string;
    user: { id: number; name: string } | null;
    /** Champs concernés : start_date, due_date, priority, assignee_id, attachments… */
    fields?: string[] | null;
}

export interface TaskDetail extends Task {
    parent: { id: number; title: string } | null;
    subtasks: Task[];
    comments: Comment[];
    attachments: Attachment[];
    activities: Activity[];
    /** Collaborateurs liés : responsable, auteurs de commentaires, personnes mentionnées. */
    followers: MiniUser[];
}

export interface ProjectPageProps {
    project: Project;
    members: Member[];
    /** Onglets du projet dans l'ordre choisi ; le premier est la vue par défaut. */
    tabs: ProjectTab[];
    can: { edit: boolean; add: boolean; manage: boolean };
}

export type ProjectTab = 'board' | 'list' | 'calendar' | 'timeline' | 'members' | 'settings';

export interface RuleAction {
    type: string;
    section_id?: number;
    section_name?: string;
    user_id?: number;
    priority?: Priority;
    days?: number;
    text?: string;
}

export interface Rule {
    id: number;
    project_id: number | null;
    name: string;
    enabled: boolean;
    trigger: string;
    trigger_section_id: number | null;
    trigger_section_name: string | null;
    trigger_section?: { id: number; name: string } | null;
    project?: ProjectBadge | null;
    actions: RuleAction[];
}

/** Fil d'actualité (menu de gauche, avatar : pastille de couleur avec l'initiale). */
export interface FeedBadge {
    id: number;
    name: string;
    color: string;
    /** Menu de gauche : l'utilisateur est abonné au fil. */
    subscribed?: boolean;
    /** Menu de gauche : épinglé en haut de la liste. */
    pinned?: boolean;
}

export interface Feed extends FeedBadge {
    description: string | null;
}

export interface FeedPost {
    id: number;
    feed_id: number;
    user_id: number | null;
    title: string;
    body: string | null;
    published_on: string;
    created_at: string;
    updated_at: string;
    user: MiniUser | null;
    attachments: Attachment[];
    /** L'utilisateur peut modifier ou supprimer l'actualité (auteur, créateur du fil ou administrateur). */
    can_manage: boolean;
}

/** Notification affichée en bulle à son arrivée (voir LiveToasts.vue). */
export interface LiveNotification {
    id: string;
    kind: 'comment' | 'mention' | 'assigned' | 'project_member' | 'feed_member' | 'task_deleted';
    message: string;
    url: string;
    /** Extrait du commentaire (nouveau commentaire, ou mention dans un commentaire). */
    excerpt: string | null;
    created_at: string;
    actor: MiniUser | null;
}
