<template>
  <div v-if="user" class="max-w-3xl mx-auto mt-8 mb-10 px-4">
    <MultiCard class="overflow-hidden shadow-xl">
      <!-- banner -->
      <div class="h-28 bg-gradient-to-r from-blue-800 to-indigo-500"></div>

      <div class="px-8 pb-8">
        <!-- avatar, name and role -->
        <div class="flex items-end gap-5 -mt-14">
          <div
            class="flex items-center justify-center w-28 h-28 shrink-0 text-5xl font-bold text-white bg-blue-600 border-4 border-gray-100 rounded-full shadow-lg dark:border-gray-800"
          >
            {{ initials }}
          </div>
          <div class="min-w-0 pb-2">
            <h2 class="!text-left !text-2xl truncate">{{ user.name }}</h2>
            <p class="text-gray-500 truncate dark:text-gray-300">{{ user.email_address }}</p>
          </div>
          <span class="px-4 py-1 mb-3 ml-auto text-sm font-semibold rounded-full" :class="roleClass">
            {{ capitalize(user.role || 'customer') }}
          </span>
        </div>

        <!-- details -->
        <div class="grid gap-4 mt-8 sm:grid-cols-2">
          <div v-for="item in details" :key="item.label" class="flex items-center gap-4 p-4 bg-white rounded-xl shadow-sm dark:bg-gray-700">
            <span class="flex items-center justify-center w-11 h-11 shrink-0 text-blue-700 bg-blue-100 rounded-full dark:bg-blue-900/40 dark:text-blue-300">
              <component :is="item.icon" class="w-5 h-5" />
            </span>
            <div class="min-w-0">
              <p class="text-xs font-semibold tracking-wide text-gray-500 uppercase dark:text-gray-300">{{ item.label }}</p>
              <p class="font-semibold truncate">{{ item.value }}</p>
            </div>
          </div>
        </div>

        <!-- user id with copy -->
        <div class="flex items-center justify-between gap-4 p-4 mt-4 bg-white rounded-xl shadow-sm dark:bg-gray-700">
          <div class="min-w-0">
            <p class="text-xs font-semibold tracking-wide text-gray-500 uppercase dark:text-gray-300">User ID</p>
            <p class="font-mono text-sm truncate">{{ user.user_id }}</p>
          </div>
          <button
            @click="copyToClipboard(user.user_id)"
            class="flex items-center px-3 py-1.5 text-sm font-medium text-blue-900 bg-blue-100 rounded-lg hover:bg-blue-200 dark:bg-blue-900/40 dark:text-blue-200"
          >
            <component :is="copied ? CopyCheck : Copy" class="w-4 h-4 mr-1" />
            {{ copied ? 'Copied' : 'Copy' }}
          </button>
        </div>

        <div class="flex items-center justify-center mt-8">
          <ButtonComp @click="handleLogout" class="rounded-full">
            Logout
          </ButtonComp>
        </div>
      </div>
    </MultiCard>
  </div>
  <ProfileLoading v-else/>
</template>

<script setup>
import apiClient from '@/api/axios';
import MultiCard from '@/components/UI/MultiCard.vue';
import { capitalize, computed, onMounted, ref } from 'vue';
import { Copy, CopyCheck, Phone, User, CalendarDays, Truck } from 'lucide-vue-next';
import ButtonComp from '@/components/UI/ButtonComp.vue';
import { useRouter } from 'vue-router';
import { useNotifications } from '@/composables/useNotifications';
import ProfileLoading from '@/components/UI/Loading/ProfileLoading.vue';

const { addNotification } = useNotifications();

let user = ref(null);
let initials = ref('');
// let roleLabel = ref('');

const getProfile = async () => {
  const response = await apiClient.get('/auth/me');
  console.log(response.data);
  user.value = response.data;
  initials.value = user.value.name[0].toUpperCase();
}

const details = computed(() => !user.value ? [] : [
  { label: 'Account type', value: { agent: 'Delivery agent', admin: 'Administrator' }[user.value.role] || 'Customer', icon: Truck },
  { label: 'Phone', value: user.value.phone_number, icon: Phone },
  { label: 'Gender', value: capitalize(user.value.gender || ''), icon: User },
  { label: 'Age', value: `${user.value.age} years`, icon: CalendarDays },
]);

const roleClass = computed(() => ({
  agent: 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300',
  admin: 'bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300',
}[user.value?.role] || 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300'));

let copied = ref(false);

const copyToClipboard = (text) => {
  navigator.clipboard.writeText(text)
    .then(() => {
      copied.value = true;
      setTimeout(() => copied.value = false, 3000);
    })
    .catch(err => console.error('Failed to copy:', err));
  addNotification("User ID Copied");
};

const router = useRouter();

const logout = () => {
  localStorage.removeItem('token');
  addNotification("Logged Out Successfully");
  router.push('/login');
};

const handleLogout = () => {
  if(confirm("Are you sure you want to logout?")){
    logout();
  }
}

onMounted(() => {
  getProfile();
})

</script>
