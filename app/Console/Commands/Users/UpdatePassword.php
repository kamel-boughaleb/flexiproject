<?php

namespace App\Console\Commands\Users;

use Illuminate\Console\Command;
use InvalidArgumentException;

/**
 * Raccourci de users:update --password : change le mot de passe d'un utilisateur.
 * L'e-mail et le mot de passe sont demandés s'ils ne sont pas passés en argument
 * (le mot de passe est alors saisi sans s'afficher, puis confirmé).
 */
class UpdatePassword extends Command
{
    use ManagesUsers;

    protected $signature = 'update-password
        {email? : Adresse e-mail de l\'utilisateur}
        {password? : Nouveau mot de passe (8 caractères minimum) ; demandé s\'il est absent}';

    protected $description = 'Changer le mot de passe d\'un utilisateur';

    public function handle(): int
    {
        $email = $this->argument('email') ?? $this->ask('Adresse e-mail de l\'utilisateur');
        $user = $email ? $this->findUser($email) : null;
        if (! $user) {
            $this->error("Aucun utilisateur avec l'adresse {$email}.");

            return self::FAILURE;
        }

        $password = $this->argument('password');
        if ($password === null) {
            $password = $this->secret('Nouveau mot de passe (8 caractères minimum)');
            if ($password !== $this->secret('Confirmez le mot de passe')) {
                $this->error('Les deux mots de passe ne correspondent pas.');

                return self::FAILURE;
            }
        }

        try {
            $user->password = $this->checkPassword($password);
        } catch (InvalidArgumentException $e) {
            $this->error($e->getMessage());

            return self::FAILURE;
        }

        // Un mot de passe défini vaut acceptation d'une éventuelle invitation en attente.
        $user->invitation_token = null;
        $user->save();

        $this->info("Mot de passe de {$user->name} <{$user->email}> mis à jour.");

        return self::SUCCESS;
    }
}
