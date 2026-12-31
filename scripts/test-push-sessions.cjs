const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

const source = fs.readFileSync('lib/pushNotifications.ts', 'utf8');
const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
const calls = [];
const client = role => ({ rpc: async (name, args) => { calls.push({ role, name, args }); return { error: null }; } });
const customer = client('customer');
const staff = client('staff');
const exportsObject = {};
const modules = {
  'react-native': { Platform: { OS: 'ios' } },
  'expo-notifications': { setNotificationHandler() {}, getPermissionsAsync: async () => ({ status: 'granted' }),
    getExpoPushTokenAsync: async () => ({ data: 'ExpoPushToken[test]' }) },
  'expo-constants': { __esModule: true, default: { easConfig: { projectId: 'test' } } },
  './supabase': { customerSupabase: customer, supabase: staff },
};
vm.runInNewContext(js, { exports: exportsObject, require: name => {
  if (!(name in modules)) throw new Error(`Unexpected module ${name}`);
  return modules[name];
} });

(async () => {
  const token = await exportsObject.registerCustomerPushDevice('ar');
  await exportsObject.registerStaffPushDevice('tr');
  await exportsObject.unregisterStaffPushDevice(token);
  await exportsObject.unregisterCustomerPushDevice(token);
  assert.deepEqual(calls.map(c => [c.role, c.name]), [
    ['customer', 'register_push_device'], ['staff', 'register_push_device'],
    ['staff', 'unregister_push_device'], ['customer', 'unregister_push_device'],
  ]);
  assert.equal(calls[0].args.p_language, 'ar');
  assert.equal(calls[1].args.p_language, 'tr');
  assert.equal(calls[2].args.p_expo_push_token, token);
  console.log('PASS: customer and staff push sessions are separate');
})().catch(error => { console.error(error); process.exitCode = 1; });
