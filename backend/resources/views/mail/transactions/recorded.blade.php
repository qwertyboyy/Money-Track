<x-mail::message>
# Transaksi {{ $details['updated'] ? 'diperbarui' : 'tersimpan' }}

Halo {{ $details['name'] }}, catatan {{ $details['type'] === 'income' ? 'uang masuk' : 'uang keluar' }} berikut sudah tersimpan di NARA.

<table width="100%">
<tr><td>Tanggal</td><td>{{ $details['transaction_date'] }}</td></tr>
<tr><td>Kategori</td><td>{{ $details['category'] }}</td></tr>
<tr><td>Nominal</td><td>Rp{{ number_format((float) $details['amount'], 2, ',', '.') }}</td></tr>
@if ($details['description'])
<tr><td>Keterangan</td><td>{{ $details['description'] }}</td></tr>
@endif
</table>

@if ($details['receipt'])
## Rincian belanja

<table width="100%">
<thead><tr><th align="left">Barang</th><th align="right">Jumlah</th><th align="right">Harga satuan</th><th align="right">Total</th></tr></thead>
<tbody>
@foreach ($details['receipt']['items'] as $item)
<tr><td>{{ $item['name'] }}</td><td align="right">{{ $item['quantity'] }}</td><td align="right">Rp{{ number_format((float) $item['unit_price'], 2, ',', '.') }}</td><td align="right">Rp{{ number_format((float) $item['total'], 2, ',', '.') }}</td></tr>
@endforeach
</tbody>
</table>

<table width="100%">
@foreach (['tax' => 'Pajak', 'service_fee' => 'Biaya layanan', 'discount' => 'Diskon', 'rounding' => 'Pembulatan'] as $key => $label)
@if ((float) ($details['receipt'][$key] ?? 0) !== 0.0)
<tr><td>{{ $label }}</td><td align="right">Rp{{ number_format((float) $details['receipt'][$key], 2, ',', '.') }}</td></tr>
@endif
@endforeach
</table>
@endif

Email ini dikirim otomatis untuk catatan keuangan akun Anda. Jika ada rincian yang keliru, periksa dan perbarui melalui aplikasi NARA.

NARA
</x-mail::message>
