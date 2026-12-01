<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;

class RandomTechnicianSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $employees = [
            [
                'name' => 'นายอำนาจ สร้อยทอง',
                'first_name' => 'นายอำนาจ',
                'last_name' => 'สร้อยทอง',
                'email' => 'tech001@vendia.com',
                'username' => 'tech001',
                'phone' => '0800000001',
                'id_card' => '1501601137412',
                'position' => 'หัวหน้าช่าง',
                'base_salary' => 13800,
            ],
            [
                'name' => 'นายวิชัย พกร',
                'first_name' => 'นายวิชัย',
                'last_name' => 'พกร',
                'email' => 'tech002@vendia.com',
                'username' => 'tech002',
                'phone' => '0800000002',
                'id_card' => '8502076050052',
                'position' => 'หัวหน้าช่าง',
                'base_salary' => 11400,
            ],
            [
                'name' => 'นายเทวฤทธิ์ กิติตุ้ย',
                'first_name' => 'นายเทวฤทธิ์',
                'last_name' => 'กิติตุ้ย',
                'email' => 'tech003@vendia.com',
                'username' => 'tech003',
                'phone' => '0800000003',
                'id_card' => '1500201257991',
                'position' => 'ผู้ช่วยช่าง',
                'base_salary' => 6400,
            ],
            [
                'name' => 'นายนพดล สีเป็ง',
                'first_name' => 'นายนพดล',
                'last_name' => 'สีเป็ง',
                'email' => 'tech004@vendia.com',
                'username' => 'tech004',
                'phone' => '0800000004',
                'id_card' => '1500200137399',
                'position' => 'ผู้ช่วยช่าง',
                'base_salary' => 6400,
            ],
            [
                'name' => 'นายอานันท์ ราชคมน์',
                'first_name' => 'นายอานันท์',
                'last_name' => 'ราชคมน์',
                'email' => 'tech005@vendia.com',
                'username' => 'tech005',
                'phone' => '0800000005',
                'id_card' => '1570500170332',
                'position' => 'กรรมการ',
                'base_salary' => 30000,
            ],
            [
                'name' => 'นางสาวธิดาลักษณ์ มุขธะวัตร',
                'first_name' => 'นางสาวธิดาลักษณ์',
                'last_name' => 'มุขธะวัตร',
                'email' => 'tech006@vendia.com',
                'username' => 'tech006',
                'phone' => '0800000006',
                'id_card' => '1350800267686',
                'position' => 'กรรมการ',
                'base_salary' => 30000,
            ],
        ];

        foreach ($employees as $emp) {
            User::updateOrCreate(
                ['email' => $emp['email']],
                [
                    'name' => $emp['name'],
                    'first_name' => $emp['first_name'],
                    'last_name' => $emp['last_name'],
                    'username' => $emp['username'],
                    'phone' => $emp['phone'],
                    'role' => 'technician',
                    'password' => 'password',
                    'id_card' => $emp['id_card'],
                    'position' => $emp['position'],
                    'base_salary' => $emp['base_salary'],
                ]
            );
        }
    }
}
