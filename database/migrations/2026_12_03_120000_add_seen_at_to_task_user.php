<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * task_user.seen_at : dernière fois que le collaborateur a ouvert la tâche (ou y a été lié). Sert au résumé
     * de l'animation d'accueil : commentaires des collègues postés depuis. Reprend la dernière mise à jour du lien.
     */
    public function up(): void
    {
        Schema::table('task_user', function (Blueprint $table) {
            $table->timestamp('seen_at')->nullable();
        });
        DB::table('task_user')->update(['seen_at' => DB::raw('updated_at')]);
    }

    public function down(): void
    {
        Schema::table('task_user', fn (Blueprint $table) => $table->dropColumn('seen_at'));
    }
};
