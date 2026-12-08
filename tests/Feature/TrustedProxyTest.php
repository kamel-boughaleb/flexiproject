<?php

namespace Tests\Feature;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use Tests\TestCase;

class TrustedProxyTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        Route::get('/visitor-ip', fn (Request $request) => $request->ip());
    }

    public function test_visitor_address_comes_from_the_front_proxy_on_the_docker_network()
    {
        $this->withServerVariables(['REMOTE_ADDR' => '10.105.0.1'])
            ->withHeader('X-Forwarded-For', '203.0.113.7')
            ->get('/visitor-ip')
            ->assertSeeText('203.0.113.7');
    }

    public function test_forwarded_address_from_a_public_caller_is_ignored()
    {
        $this->withServerVariables(['REMOTE_ADDR' => '198.51.100.20'])
            ->withHeader('X-Forwarded-For', '203.0.113.7')
            ->get('/visitor-ip')
            ->assertSeeText('198.51.100.20');
    }
}
