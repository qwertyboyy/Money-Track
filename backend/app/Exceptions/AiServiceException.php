<?php

namespace App\Exceptions;

use RuntimeException;

class AiServiceException extends RuntimeException
{
    public function __construct(string $message = 'Layanan AI belum dapat merespons. Coba lagi.', public readonly int $status = 502)
    {
        parent::__construct($message);
    }
}
