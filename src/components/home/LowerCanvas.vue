<template>
  <MultiCard class="w-full p-6 bg-white rounded-lg shadow-md mx-auto">
    <h2 class="mb-5">
      Our Delivery in Motion
    </h2>

    <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <!-- App screenshots: shown whole (no cropping or stretching) on a dark backdrop -->
      <figure class="h-[28rem] overflow-hidden rounded-xl bg-gray-900 shadow">
        <img
          :src="role === 'agent' ? '/src/assets/static/D_1.png' : '/src/assets/static/C_1.png'"
          alt="App screenshot 1"
          class="h-full w-full object-contain"
        />
      </figure>

      <figure class="h-[28rem] overflow-hidden rounded-xl bg-gray-900 shadow">
        <img
          :src="role === 'agent' ? '/src/assets/static/D_2.png' : '/src/assets/static/C_2.png'"
          alt="App screenshot 2"
          class="h-full w-full object-contain"
        />
      </figure>

      <!-- Photos: keep their proportions and crop the edges a little to fill the frame -->
      <figure class="aspect-[5/4] overflow-hidden rounded-xl shadow">
        <img
          src="/src/assets/static/img_1.png"
          alt="Delivery agent handing over a parcel"
          class="h-full w-full object-cover"
        />
      </figure>

      <figure class="aspect-[5/4] overflow-hidden rounded-xl shadow">
        <img
          src="/src/assets/static/img_2.png"
          alt="Parcel delivery in progress"
          class="h-full w-full object-cover"
        />
      </figure>
    </div>
  </MultiCard>
</template>

<script setup>
import MultiCard from '@/components/UI/MultiCard.vue';
const role = localStorage.getItem('role');
</script>
