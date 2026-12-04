<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

/**
 * Trạng thái CUỐI của món trong đơn khi sửa (bopcamping-3oky) — dùng chung admin và khách.
 * SL 0 = bỏ món. Quyền sửa kiểm ở controller (admin middleware / chủ đơn), luật nghiệp vụ ở
 * OrderItemsEditor. Giới hạn số dòng như checkout (CWE-770).
 */
class UpdateOrderItemsRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string,mixed> */
    public function rules(): array
    {
        return [
            'items' => ['nullable', 'array', 'max:50'],
            'items.*.product_id' => ['required', 'integer', 'exists:products,id'],
            'items.*.quantity' => ['required', 'integer', 'min:0', 'max:99'],
            'combos' => ['nullable', 'array', 'max:20'],
            'combos.*.combo_id' => ['required', 'integer', 'exists:combos,id'],
            'combos.*.quantity' => ['required', 'integer', 'min:0', 'max:10'],
            // Thuê trải nghiệm (bopcamping-8v5k) — chỉ controller admin đọc; khách gửi lên cũng bị bỏ qua.
            'trials' => ['nullable', 'array', 'max:30'],
            'trials.*.product_id' => ['required', 'integer', 'exists:products,id'],
            'trials.*.quantity' => ['required', 'integer', 'min:0', 'max:99'],
            'trials.*.price' => ['required', 'integer', 'min:0', 'max:100000000'],
            'trials.*.deposit' => ['required', 'integer', 'min:0', 'max:100000000'],
        ];
    }

    /** @return array<string,string> */
    public function messages(): array
    {
        return [
            'trials.*.price.*' => 'Giá thuê trải nghiệm phải là số tiền từ 0đ trở lên.',
            'trials.*.deposit.*' => 'Tiền cọc món trải nghiệm phải là số tiền từ 0đ trở lên.',
        ];
    }

    /** @return array{0:array<int,array{product_id:int,quantity:int}>,1:array<int,array{combo_id:int,quantity:int}>} */
    public function lines(): array
    {
        $data = $this->validated();

        return [$data['items'] ?? [], $data['combos'] ?? []];
    }

    /**
     * Trạng thái cuối của món trải nghiệm; null = request không gửi trường này → giữ nguyên.
     *
     * @return array<int,array{product_id:int,quantity:int,price:int,deposit:int}>|null
     */
    public function trialLines(): ?array
    {
        return $this->has('trials') ? ($this->validated()['trials'] ?? []) : null;
    }
}
