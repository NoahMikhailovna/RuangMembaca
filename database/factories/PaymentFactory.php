<?php

namespace Database\Factories;

use App\Models\Payment;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Payment>
 */
class PaymentFactory extends Factory
{
    public function definition(): array
    {
        return [
            'user_id' => User::factory(),
            'type' => Payment::TYPE_PENULIS,
            'amount' => Payment::AUTHOR_PRICE,
            'status' => Payment::STATUS_PENDING,
            'gateway' => 'saweria',
            'order_id' => Payment::generateOrderCode(),
        ];
    }
}
