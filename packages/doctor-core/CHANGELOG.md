# Changelog

## [1.15.2](https://github.com/geoql/doctor/compare/doctor-core-v1.15.1...doctor-core-v1.15.2) (2026-12-20)


### Bug Fixes

* **core:** ignore tab bars and loading placeholders in feature-card grid rule ([#466](https://github.com/geoql/doctor/issues/466)) ([191f725](https://github.com/geoql/doctor/commit/191f725b0f64af8bac8cc4512a5d203d4948b7b9))

## [1.15.1](https://github.com/geoql/doctor/compare/doctor-core-v1.15.0...doctor-core-v1.15.1) (2026-12-20)


### Documentation

* include Nuxt 5 in supported-version claims ([#464](https://github.com/geoql/doctor/issues/464)) ([c957bbf](https://github.com/geoql/doctor/commit/c957bbfbcd90a4b728a9a851a5be9105569c85e5))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @geoql/oxlint-plugin-nuxt-doctor bumped to 1.3.1

## [1.15.0](https://github.com/geoql/doctor/compare/doctor-core-v1.14.0...doctor-core-v1.15.0) (2026-12-20)


### Features

* **nuxt-plugin:** support Nuxt 5 and move the docs app to Nuxt 5 alpha ([#459](https://github.com/geoql/doctor/issues/459)) ([31b5f49](https://github.com/geoql/doctor/commit/31b5f4988380eaf5bd9aa307dc557521e3bb537c))


### Bug Fixes

* **core:** stop flagging documented public tokens in runtimeConfig.public ([#462](https://github.com/geoql/doctor/issues/462)) ([707fd9a](https://github.com/geoql/doctor/commit/707fd9a34d3f7bd5383e7305fce1776445fac931))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @geoql/oxlint-plugin-nuxt-doctor bumped to 1.3.0
    * @geoql/oxlint-plugin-vue-doctor bumped to 1.4.8

## [1.14.0](https://github.com/geoql/doctor/compare/doctor-core-v1.13.2...doctor-core-v1.14.0) (2026-12-20)


### Features

* **core:** let config declare dead-code entry points ([6026220](https://github.com/geoql/doctor/commit/6026220be02a9a9baaae90778ec0412f866ff37a))
* **core:** let config declare dead-code entry points ([b4b1629](https://github.com/geoql/doctor/commit/b4b162969b7efc742932cb6069a75f989ff2bbd6))

## [1.13.2](https://github.com/geoql/doctor/compare/doctor-core-v1.13.1...doctor-core-v1.13.2) (2026-12-20)


### Bug Fixes

* **core:** gate the exit code on the score threshold ([9bcd950](https://github.com/geoql/doctor/commit/9bcd95072f7950b8197943a1fcc9c01aa80fe0f7))
* **core:** gate the exit code on the score threshold ([f4509be](https://github.com/geoql/doctor/commit/f4509be24e9218afc5a0301bd49850410d02cd0d))
* **core:** keep Nuxt shared auto-imports and Nitro builder out of dead-code ([4427a56](https://github.com/geoql/doctor/commit/4427a5686d602669bebce1741920eecd2f15512a))
* **core:** keep Nuxt shared auto-imports and Nitro builder out of dead-code ([e6fcc70](https://github.com/geoql/doctor/commit/e6fcc701a75421b5486f28a8c33b3c0e37350c5f))

## [1.13.1](https://github.com/geoql/doctor/compare/doctor-core-v1.13.0...doctor-core-v1.13.1) (2026-12-13)


### Bug Fixes

* **core:** only emit annotations inside github actions ([#440](https://github.com/geoql/doctor/issues/440)) ([f7e86b5](https://github.com/geoql/doctor/commit/f7e86b5c9741623b3f9149c048e6abc8513decda))
* **deps:** every dependency on its latest release ([#441](https://github.com/geoql/doctor/issues/441)) ([39aeaab](https://github.com/geoql/doctor/commit/39aeaab8adef3770ae22610d30635391f88ee002))
* **deps:** restore the peer ranges the 12 Dec dependency sweep narrowed ([a4b8cdc](https://github.com/geoql/doctor/commit/a4b8cdc36def64d270511e053fe937a63ae144e5))
* **deps:** restore the peer ranges the 12 Dec dependency sweep narrowed ([d57507e](https://github.com/geoql/doctor/commit/d57507e21e889d489f0c67b8bddac2e7078e2866))


### Miscellaneous

* **deps-dev:** bump knip from 6.50.0 to 6.51.1 ([#433](https://github.com/geoql/doctor/issues/433)) ([59e8607](https://github.com/geoql/doctor/commit/59e8607c3ede41306955adb9e3e1cd34efefba4f))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @geoql/oxlint-plugin-nuxt-doctor bumped to 1.2.8
    * @geoql/oxlint-plugin-vue-doctor bumped to 1.4.7

## [1.13.0](https://github.com/geoql/doctor/compare/doctor-core-v1.12.0...doctor-core-v1.13.0) (2026-12-03)


### Features

* **core:** scaffold keyless push in ci install ([#424](https://github.com/geoql/doctor/issues/424)) ([f81f209](https://github.com/geoql/doctor/commit/f81f2094c1422171292dec0f6444061899f169a9))

## [1.12.0](https://github.com/geoql/doctor/compare/doctor-core-v1.11.1...doctor-core-v1.12.0) (2026-12-03)


### Features

* **core:** push from github actions with an oidc token instead of an api key ([#418](https://github.com/geoql/doctor/issues/418)) ([1255905](https://github.com/geoql/doctor/commit/1255905de9885c73720e4cc7478129b099bb2a83))


### Bug Fixes

* **core:** follow the server push contract after its security review ([#421](https://github.com/geoql/doctor/issues/421)) ([c4defa4](https://github.com/geoql/doctor/commit/c4defa4d7acee08f53b4d575910827d056e31fa9))
* **core:** follow the server push contract for oidc pushes ([#420](https://github.com/geoql/doctor/issues/420)) ([5581edf](https://github.com/geoql/doctor/commit/5581edfb69f7702be2d8594ba1ef3452605b8717))
* **core:** wait up to 20 s for a push response ([#423](https://github.com/geoql/doctor/issues/423)) ([1fcb167](https://github.com/geoql/doctor/commit/1fcb167abe755a3320d659eac569735ef4eac84e))

## [1.11.1](https://github.com/geoql/doctor/compare/doctor-core-v1.11.0...doctor-core-v1.11.1) (2026-12-03)


### Bug Fixes

* **core:** scan dot-prefixed file names such as `..foo.vue` ([#416](https://github.com/geoql/doctor/issues/416)) ([889de9b](https://github.com/geoql/doctor/commit/889de9b0043de0e178184a7d89d6051ff6ab6ef2))

## [1.11.0](https://github.com/geoql/doctor/compare/doctor-core-v1.10.2...doctor-core-v1.11.0) (2026-12-03)


### Features

* **cli:** add ci upgrade to move installed doctor workflows to the current template ([#410](https://github.com/geoql/doctor/issues/410)) ([9bac2a2](https://github.com/geoql/doctor/commit/9bac2a2c78b8ed09e74273853f133066b89cbe63))
* **cli:** add rules category, ignore-tag, unignore-tag and list --configured ([#409](https://github.com/geoql/doctor/issues/409)) ([4639fb6](https://github.com/geoql/doctor/commit/4639fb6758d3d0b44b895215c50ba83c9c189a53))
* **core:** accept retired rule ids in config with a one-time warning ([#405](https://github.com/geoql/doctor/issues/405)) ([43524ca](https://github.com/geoql/doctor/commit/43524ca51b5a38d4252b36147949ecba666866c0))
* **core:** show skipped and failed passes in the agent and pretty reports ([#407](https://github.com/geoql/doctor/issues/407)) ([ed48f1d](https://github.com/geoql/doctor/commit/ed48f1d52c81b7b6431b08a56b31f7f2ef3c920b))


### Bug Fixes

* **core:** honor workspace and git ignores when scanning a single package ([#408](https://github.com/geoql/doctor/issues/408)) ([76e7c08](https://github.com/geoql/doctor/commit/76e7c089ae30c5092e8acaf3daecac5a361a3ec7))
* **core:** keep `..`-prefixed files inside the root and end oxlint options with `--` ([#402](https://github.com/geoql/doctor/issues/402)) ([b1f8f3c](https://github.com/geoql/doctor/commit/b1f8f3c89f9ea3ef93c2d067eb4d8b8bc9e89cd5))
* **core:** keep a project oxlint-suppressions.json from dropping doctor findings ([#404](https://github.com/geoql/doctor/issues/404)) ([cb152a6](https://github.com/geoql/doctor/commit/cb152a6a7fb86ce4581a62d57213122501d383b6))
* **core:** mark a run with a failed pass incomplete and keep its findings out of "fixed" ([#414](https://github.com/geoql/doctor/issues/414)) ([64340fa](https://github.com/geoql/doctor/commit/64340fa675b335e3ac2e2c633e982849168e44b8))
* **core:** run oxlint from the real root so excludes match through a symlink ([#412](https://github.com/geoql/doctor/issues/412)) ([db674cf](https://github.com/geoql/doctor/commit/db674cfb261b394d73abb11094c742f56170ca5d))
* **core:** treat npm, yarn and bun workspaces like pnpm workspaces ([#413](https://github.com/geoql/doctor/issues/413)) ([838d116](https://github.com/geoql/doctor/commit/838d116334b882a5eb466b5da5551d2e19001e46))
* **core:** warn once when a project oxlint is too old to isolate bulk suppressions ([#415](https://github.com/geoql/doctor/issues/415)) ([5fbf5ef](https://github.com/geoql/doctor/commit/5fbf5efe0e06aa910d4e7671ee6d5aa0a8e55fce))
* **deps:** bump @vue/compiler-sfc from 3.5.45 to 3.5.46 ([#356](https://github.com/geoql/doctor/issues/356)) ([842988d](https://github.com/geoql/doctor/commit/842988d7553f8198a862d65774295eb831ce7920))
* **deps:** bump every dependency to its latest release ([#400](https://github.com/geoql/doctor/issues/400)) ([098673b](https://github.com/geoql/doctor/commit/098673b7bdef1adb19e6fa5cfd4f8868cdbe11f5))
* **deps:** bump oxc-parser from 0.159.0 to 0.160.0 ([#367](https://github.com/geoql/doctor/issues/367)) ([41d7a09](https://github.com/geoql/doctor/commit/41d7a098b3a431a5547299c3332acd5498c7cb02))
* **deps:** bump oxlint from 1.94.0 to 1.95.0 ([#373](https://github.com/geoql/doctor/issues/373)) ([fb89296](https://github.com/geoql/doctor/commit/fb892960e0d8d2f846877d6bf7fc559d0b337f3c))


### Miscellaneous

* **deps-dev:** bump @types/node from 26.6.6 to 26.6.11 ([#380](https://github.com/geoql/doctor/issues/380)) ([fad65c6](https://github.com/geoql/doctor/commit/fad65c653e7d1676e9a0e39daf4977f8b3c806fc))
* **deps-dev:** bump @vue/compiler-core from 3.5.45 to 3.5.46 ([#355](https://github.com/geoql/doctor/issues/355)) ([2f949c4](https://github.com/geoql/doctor/commit/2f949c49d10d4b64a890886aca23ce9f860e7c51))
* **deps-dev:** bump knip from 6.46.1 to 6.47.0 ([#354](https://github.com/geoql/doctor/issues/354)) ([fa66071](https://github.com/geoql/doctor/commit/fa660718f3175046db76224a0ad42a98a16c9903))
* **deps-dev:** bump knip from 6.47.0 to 6.48.0 ([#364](https://github.com/geoql/doctor/issues/364)) ([9953dae](https://github.com/geoql/doctor/commit/9953dae64820fdd3aeb4fd81ee66d976779ef787))
* **deps-dev:** bump knip from 6.48.0 to 6.49.0 ([#389](https://github.com/geoql/doctor/issues/389)) ([f2cf343](https://github.com/geoql/doctor/commit/f2cf3433ce8d20fb2e18567ffb257f421c8c5fc0))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @geoql/oxlint-plugin-nuxt-doctor bumped to 1.2.7
    * @geoql/oxlint-plugin-vue-doctor bumped to 1.4.6

## [1.10.2](https://github.com/geoql/doctor/compare/doctor-core-v1.10.1...doctor-core-v1.10.2) (2026-11-20)


### Bug Fixes

* **core:** roll up --project score and gate from each workspace's surfaces ([#347](https://github.com/geoql/doctor/issues/347)) ([f3b6936](https://github.com/geoql/doctor/commit/f3b69360d5bac42be327627b44d6d989bdb458c4))

## [1.10.1](https://github.com/geoql/doctor/compare/doctor-core-v1.10.0...doctor-core-v1.10.1) (2026-11-20)


### Bug Fixes

* **core:** gate --project aggregates and annotate test files consistently ([#346](https://github.com/geoql/doctor/issues/346)) ([ca5e967](https://github.com/geoql/doctor/commit/ca5e96702e3a77a65eec01c5624d12edb900c219)), closes [#342](https://github.com/geoql/doctor/issues/342)
* **core:** report listed, scored and unscored test-file counts ([#344](https://github.com/geoql/doctor/issues/344)) ([b99640b](https://github.com/geoql/doctor/commit/b99640bf13e567d57c86ae2bdd42ba4d1fedf071)), closes [#343](https://github.com/geoql/doctor/issues/343)

## [1.10.0](https://github.com/geoql/doctor/compare/doctor-core-v1.9.0...doctor-core-v1.10.0) (2026-11-20)


### Features

* **vue-cli,nuxt-cli:** read the push api key from DOCTOR_API_KEY ([#330](https://github.com/geoql/doctor/issues/330)) ([1913f62](https://github.com/geoql/doctor/commit/1913f62f0f5d7ddbc2c6e18b9d7709383a7ce010)), closes [#324](https://github.com/geoql/doctor/issues/324)


### Bug Fixes

* **core,vue-plugin:** pass project capabilities to oxlint plugin rules ([#335](https://github.com/geoql/doctor/issues/335)) ([3044828](https://github.com/geoql/doctor/commit/3044828519f5a9a7715528d35ba1361272d478a4))
* **core:** skip auto-import findings in plain vitest test files ([#331](https://github.com/geoql/doctor/issues/331)) ([dc348f7](https://github.com/geoql/doctor/commit/dc348f72f0e6b5d6bf8ce67d4c24779547c18bd6)), closes [#325](https://github.com/geoql/doctor/issues/325)
* **core:** skip og-image-defined on noindex and auth-gated pages ([#328](https://github.com/geoql/doctor/issues/328)) ([5e9d299](https://github.com/geoql/doctor/commit/5e9d299228ae18d4f15dfdc819f88e1b2be4080b)), closes [#321](https://github.com/geoql/doctor/issues/321)
* **core:** skip useSeoMeta-on-public-page on noindex and auth-gated pages ([#334](https://github.com/geoql/doctor/issues/334)) ([e4007cb](https://github.com/geoql/doctor/commit/e4007cbef18305f21c49dbc22dfc72e9c6f5f103))
* **core:** skip vue auto-import findings in tests vitest runs without autoimport ([#339](https://github.com/geoql/doctor/issues/339)) ([b3fc8d3](https://github.com/geoql/doctor/commit/b3fc8d3c716db21fe520afa0c292913a60f89fac))
* **core:** stop dead-code reporting vue-tsc that vue-tsc-in-devDeps requires ([#332](https://github.com/geoql/doctor/issues/332)) ([e244f2d](https://github.com/geoql/doctor/commit/e244f2d4bfe8dadd2d83ced5e5fc29c07ca4624c)), closes [#323](https://github.com/geoql/doctor/issues/323)
* **core:** treat convention files and git-hook scripts as dead-code entries ([#329](https://github.com/geoql/doctor/issues/329)) ([c77caa1](https://github.com/geoql/doctor/commit/c77caa16511c3554e25dcc4c94cf0b3cc506ef00)), closes [#322](https://github.com/geoql/doctor/issues/322)
* **deps:** bump @vue/compiler-sfc from 3.5.44 to 3.5.45 ([#281](https://github.com/geoql/doctor/issues/281)) ([f4d6009](https://github.com/geoql/doctor/commit/f4d600907059dc6e800edd98aba470e9f56cef78))
* **deps:** bump oxc-parser from 0.157.0 to 0.158.0 ([#300](https://github.com/geoql/doctor/issues/300)) ([0205368](https://github.com/geoql/doctor/commit/02053689866a35caf9e372bb4c22e8eec74082db))
* **deps:** bump oxc-parser from 0.158.0 to 0.159.0 ([#318](https://github.com/geoql/doctor/issues/318)) ([871c16d](https://github.com/geoql/doctor/commit/871c16d4be772513c36c45dd99179d7d2e6a4395))
* **deps:** bump oxlint from 1.90.0 to 1.91.0 ([#285](https://github.com/geoql/doctor/issues/285)) ([9c352ab](https://github.com/geoql/doctor/commit/9c352ab3e347456ce41d1c97ec252e5ffb9e0e29))
* **deps:** bump oxlint from 1.91.0 to 1.92.0 ([#291](https://github.com/geoql/doctor/issues/291)) ([26b329d](https://github.com/geoql/doctor/commit/26b329de64cbd794dffb01febb541c56a0844d5c))
* **deps:** bump oxlint from 1.92.0 to 1.93.0 ([#299](https://github.com/geoql/doctor/issues/299)) ([e842294](https://github.com/geoql/doctor/commit/e8422940a8e1001d81719be4d2d011ef978451c7))
* **deps:** bump oxlint from 1.93.0 to 1.94.0 ([#319](https://github.com/geoql/doctor/issues/319)) ([ee8d640](https://github.com/geoql/doctor/commit/ee8d640a213efc5ddcdbc832c926e607b292e42d))
* **deps:** bump semver from 7.8.5 to 7.8.6 ([#272](https://github.com/geoql/doctor/issues/272)) ([d50cde2](https://github.com/geoql/doctor/commit/d50cde243bb084672b8218246376c843a75b7c79))
* **deps:** update all dependencies to latest ([#326](https://github.com/geoql/doctor/issues/326)) ([ceae56b](https://github.com/geoql/doctor/commit/ceae56b0299787206b98538e1933eb8edbc23f86))


### Miscellaneous

* **deps-dev:** bump @vue/compiler-core from 3.5.44 to 3.5.45 ([#277](https://github.com/geoql/doctor/issues/277)) ([927830c](https://github.com/geoql/doctor/commit/927830ca79a135611893629438a7341e371f432e))
* **deps-dev:** bump knip from 6.44.1 to 6.44.2 ([#292](https://github.com/geoql/doctor/issues/292)) ([e496e70](https://github.com/geoql/doctor/commit/e496e7077e5371c99864dc3db3e37c647c6d9e66))
* **deps-dev:** bump knip from 6.44.2 to 6.45.1 ([#302](https://github.com/geoql/doctor/issues/302)) ([b78a0f6](https://github.com/geoql/doctor/commit/b78a0f666f1a62c897bf5fca4d4ea44d31edce82))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @geoql/oxlint-plugin-nuxt-doctor bumped to 1.2.6
    * @geoql/oxlint-plugin-vue-doctor bumped to 1.4.5

## [1.9.0](https://github.com/geoql/doctor/compare/doctor-core-v1.8.4...doctor-core-v1.9.0) (2026-11-03)


### Features

* **core:** add --baseline comparison with stable diagnostic fingerprints ([#259](https://github.com/geoql/doctor/issues/259)) ([9c20f84](https://github.com/geoql/doctor/commit/9c20f849e013f002eaf8aded9b1d4df83c8c400d))
* **core:** add --scope contextual with per-rule diffScope ownership ([#263](https://github.com/geoql/doctor/issues/263)) ([1354bb1](https://github.com/geoql/doctor/commit/1354bb19a848374493bc0e2e5840a53cab218b97))
* **core:** add --scope files|changed|lines with --base and merge-base detection ([#262](https://github.com/geoql/doctor/issues/262)) ([608a212](https://github.com/geoql/doctor/commit/608a21246e5988c8bdb0bc376e1a6822472d3a73))
* **core:** add install --agent-hooks and docs llms.txt / llms-full.txt ([#261](https://github.com/geoql/doctor/issues/261)) ([84dc417](https://github.com/geoql/doctor/commit/84dc417657efe91551e89a1c021c941feaf2d7ce))
* **core:** add rule tags, config ignore/surfaces, and rules set/enable/disable ([#260](https://github.com/geoql/doctor/issues/260)) ([44c55b9](https://github.com/geoql/doctor/commit/44c55b9986bbef668e5e8d1fb09e073c0027358f))
* **core:** port react.doctor 0.9.x rule fixes ([#258](https://github.com/geoql/doctor/issues/258)) ([ffd6d34](https://github.com/geoql/doctor/commit/ffd6d349344ebd67efd6233aface5ce5a2a36a79))
* **vue-cli:** add --warning-exit-code, positional files, nested-workspace exclusion ([#256](https://github.com/geoql/doctor/issues/256)) ([7f14baa](https://github.com/geoql/doctor/commit/7f14baaf2e9a1b311d5a41dd98adc67f65e72887))


### Bug Fixes

* **doctor-core:** read vite plugin options and knip dependencies key in dead-code pass ([#255](https://github.com/geoql/doctor/issues/255)) ([2a568fc](https://github.com/geoql/doctor/commit/2a568fc05c9d439ad2cb7657f9c31290e50fbaf4))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @geoql/oxlint-plugin-nuxt-doctor bumped to 1.2.5
    * @geoql/oxlint-plugin-vue-doctor bumped to 1.4.4

## [1.8.4](https://github.com/geoql/doctor/compare/doctor-core-v1.8.3...doctor-core-v1.8.4) (2026-11-03)


### Bug Fixes

* **deps:** bump c12 from 4.0.0-rc.2 to 4.0.0-rc.4 ([#253](https://github.com/geoql/doctor/issues/253)) ([135b663](https://github.com/geoql/doctor/commit/135b663f3874a30685c4b1ab2b51484a2bf0d830))


### Miscellaneous

* **deps:** bump all dependencies (nuxt 4.6.4) ([f143d51](https://github.com/geoql/doctor/commit/f143d51de715dcde23e21a2014053302aed878bc))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @geoql/oxlint-plugin-nuxt-doctor bumped to 1.2.4
    * @geoql/oxlint-plugin-vue-doctor bumped to 1.4.3

## [1.8.3](https://github.com/geoql/doctor/compare/doctor-core-v1.8.2...doctor-core-v1.8.3) (2026-10-28)


### Bug Fixes

* **deps:** bump zod from 4.6.1 to 4.6.2 ([#236](https://github.com/geoql/doctor/issues/236)) ([74e6c0b](https://github.com/geoql/doctor/commit/74e6c0b9e420770fac2785f403bf9d6f76d0ccc4))
* **deps:** bump zod from 4.6.2 to 4.6.3 ([#241](https://github.com/geoql/doctor/issues/241)) ([685d074](https://github.com/geoql/doctor/commit/685d074d9ba8d3d8e68dcdac7bd384acd80ff5a0))
* **deps:** bump zod from 4.6.3 to 4.6.5 ([#243](https://github.com/geoql/doctor/issues/243)) ([3afa303](https://github.com/geoql/doctor/commit/3afa303b7e6d498b7b31fe74f98583d0370c6c35))


### Miscellaneous

* **deps:** upgrade to nuxt 4.6.2, node 26, latest deps ([#249](https://github.com/geoql/doctor/issues/249)) ([0d7244e](https://github.com/geoql/doctor/commit/0d7244e70e84e4445260d60c5890ff6c438e73f5))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @geoql/oxlint-plugin-nuxt-doctor bumped to 1.2.3
    * @geoql/oxlint-plugin-vue-doctor bumped to 1.4.2

## [1.8.2](https://github.com/geoql/doctor/compare/doctor-core-v1.8.1...doctor-core-v1.8.2) (2026-09-11)


### Bug Fixes

* **deps:** bump oxc-parser from 0.140.0 to 0.142.0 ([#159](https://github.com/geoql/doctor/issues/159)) ([9390969](https://github.com/geoql/doctor/commit/93909691b898c0714d3e0fafb90017b1385d204d))
* **deps:** bump oxc-parser from 0.143.0 to 0.144.0 ([#207](https://github.com/geoql/doctor/issues/207)) ([21c7622](https://github.com/geoql/doctor/commit/21c7622e81b53475d41ea89e37584f596b3ca62c))
* **deps:** bump oxlint from 1.75.0 to 1.76.0 ([#165](https://github.com/geoql/doctor/issues/165)) ([4888d34](https://github.com/geoql/doctor/commit/4888d347674cfddd8a12e94997358fc0a64e986a))
* **deps:** bump oxlint from 1.77.0 to 1.78.0 ([#210](https://github.com/geoql/doctor/issues/210)) ([6e61832](https://github.com/geoql/doctor/commit/6e618321f81edb6efa981737a22348210bd361c2))
* **deps:** bump oxlint from 1.78.0 to 1.79.0 ([#228](https://github.com/geoql/doctor/issues/228)) ([431a28c](https://github.com/geoql/doctor/commit/431a28c639ab48aae4b6a282523052c0e052ef0e))


### Miscellaneous

* **deps-dev:** bump @types/node from 26.1.1 to 26.1.2 ([#164](https://github.com/geoql/doctor/issues/164)) ([2051941](https://github.com/geoql/doctor/commit/205194172b5c06f49683cf4a326724cca62c5a4b))
* **deps-dev:** bump @types/node from 26.1.2 to 26.2.0 ([#197](https://github.com/geoql/doctor/issues/197)) ([20b5d9e](https://github.com/geoql/doctor/commit/20b5d9e73f715ea8c338e9c911de44c665dfe4d7))
* **deps-dev:** bump @types/semver from 7.7.1 to 7.8.0 ([#189](https://github.com/geoql/doctor/issues/189)) ([740076e](https://github.com/geoql/doctor/commit/740076e2d633edc6d349807636ea1138c5fa3310))
* **deps-dev:** bump knip from 6.29.0 to 6.31.0 ([#186](https://github.com/geoql/doctor/issues/186)) ([04cbe18](https://github.com/geoql/doctor/commit/04cbe18c9439b7c136462f139ab102beef89d52d))
* **deps-dev:** bump knip from 6.31.0 to 6.32.0 ([#191](https://github.com/geoql/doctor/issues/191)) ([7b6ff38](https://github.com/geoql/doctor/commit/7b6ff3854113bd38c2c5c652c2e8be9e61c94f61))
* **deps-dev:** bump knip from 6.32.0 to 6.32.1 ([#209](https://github.com/geoql/doctor/issues/209)) ([8892c36](https://github.com/geoql/doctor/commit/8892c36f59c395d2b5836bc35f68338dc0dbd2ac))
* **deps-dev:** bump knip from 6.32.1 to 6.32.2 ([#213](https://github.com/geoql/doctor/issues/213)) ([a6ac1f8](https://github.com/geoql/doctor/commit/a6ac1f81899afd809702d2c4456cd21381a54751))
* **deps:** bump dependencies ✨ ([fa825f0](https://github.com/geoql/doctor/commit/fa825f03c592c2a349cc90aa90a75a734e4304db))
* **deps:** bump dependencies ✨ ([3cf3f9d](https://github.com/geoql/doctor/commit/3cf3f9df15819e0370cc0a309d36c79208c6c35c))
* **deps:** bump toolchain + deps (vite-plus 0.3.1, oxlint 1.82, vitest 4.1.11) ([b3a584c](https://github.com/geoql/doctor/commit/b3a584ce7e3c1a66e78e707ff48a1636fa6f2b9f))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @geoql/oxlint-plugin-nuxt-doctor bumped to 1.2.2
    * @geoql/oxlint-plugin-vue-doctor bumped to 1.4.1

## [1.8.1](https://github.com/geoql/doctor/compare/doctor-core-v1.8.0...doctor-core-v1.8.1) (2026-07-27)


### Bug Fixes

* **core:** stop flagging v-for alias .value as a ref deref ([c961c62](https://github.com/geoql/doctor/commit/c961c62c764831dc69e78aa69473937a3d8a115e))
* **core:** stop flagging variant selectors and JS brackets as arbitrary values ([899cc31](https://github.com/geoql/doctor/commit/899cc31c00d9adbcb5275e7ab66430fb4ab24e1f))

## [1.8.0](https://github.com/geoql/doctor/compare/doctor-core-v1.7.0...doctor-core-v1.8.0) (2026-07-27)


### Features

* **core:** wave-1 anti-slop design rules (react.doctor 0.8.x parity) ([276b5eb](https://github.com/geoql/doctor/commit/276b5eb20b9fe74072ed8d1aa1093c9dccc1c0b1))
* design subcommand (shadscan-vue) + test-surface score exclusion ([216a8dc](https://github.com/geoql/doctor/commit/216a8dc91eefd5bf0e450f87b4280ae8eb8f3b79))

## [1.7.0](https://github.com/geoql/doctor/compare/doctor-core-v1.6.0...doctor-core-v1.7.0) (2026-07-26)


### Features

* --push-workspace flag for monorepo score series ([50cac92](https://github.com/geoql/doctor/commit/50cac9299654a969f439b3877dd3913dcd92b99b))


### Miscellaneous

* **deps-dev:** bump knip from 6.26.0 to 6.27.0 ([#147](https://github.com/geoql/doctor/issues/147)) ([35a5241](https://github.com/geoql/doctor/commit/35a52418d130dcd3746e46f6a633bbc81b47fa77))

## [1.6.0](https://github.com/geoql/doctor/compare/doctor-core-v1.5.0...doctor-core-v1.6.0) (2026-07-15)


### Features

* **monorepo:** add --changed-files-from and --include-untracked git-scope flags ([d007899](https://github.com/geoql/doctor/commit/d0078996df4574ff046743a00bf250ca5a0236a3))
* **vue-plugin:** add security/markdown-it-unsanitized-html rule ([1a0a418](https://github.com/geoql/doctor/commit/1a0a418528037c2db5f07afafdea1fa10c1f3843))


### Bug Fixes

* **deps:** bump oxc-parser from 0.139.0 to 0.140.0 ([#143](https://github.com/geoql/doctor/issues/143)) ([0b91ca6](https://github.com/geoql/doctor/commit/0b91ca6fc8afaa15462b5e83a6bdc09c8d608772))
* **deps:** bump oxlint from 1.73.0 to 1.74.0 ([#144](https://github.com/geoql/doctor/issues/144)) ([5ac15f2](https://github.com/geoql/doctor/commit/5ac15f2fae678532d1d22ed083464a7371d6bf4e))


### Code Refactoring

* **core:** make Capability a strict union, not string ([dc697cd](https://github.com/geoql/doctor/commit/dc697cd77d3eb9743d84403a3b9dd7808d626c4f))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @geoql/oxlint-plugin-nuxt-doctor bumped to 1.2.1
    * @geoql/oxlint-plugin-vue-doctor bumped to 1.4.0

## [1.5.0](https://github.com/geoql/doctor/compare/doctor-core-v1.4.1...doctor-core-v1.5.0) (2026-07-12)


### Features

* **monorepo:** add 4 Vue/Nuxt rules + extend cleanup detection + fix --staged scope ([7b7219b](https://github.com/geoql/doctor/commit/7b7219b92eaafab88629280a53439856188355dd))


### Bug Fixes

* **deps:** bump oxc-parser from 0.138.0 to 0.139.0 ([#127](https://github.com/geoql/doctor/issues/127)) ([e665f80](https://github.com/geoql/doctor/commit/e665f8026fc0485d1c06bb0a6a6519aaab79a287))


### Miscellaneous

* **deps-dev:** bump vitest from 4.1.9 to 4.1.10 ([#128](https://github.com/geoql/doctor/issues/128)) ([f2762e0](https://github.com/geoql/doctor/commit/f2762e085e2fadf2e44655c9c41cceb1a370c8fa))
* **monorepo:** bump deps (oxlint 1.73, vite-plus 0.2.4, vitest coverage 4.1.10, pnpm 11.11) ([6e78255](https://github.com/geoql/doctor/commit/6e7825577a4afff70183fb6ef9d1a3b72836f879))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @geoql/oxlint-plugin-nuxt-doctor bumped to 1.2.0
    * @geoql/oxlint-plugin-vue-doctor bumped to 1.3.0

## [1.4.1](https://github.com/geoql/doctor/compare/doctor-core-v1.4.0...doctor-core-v1.4.1) (2026-07-06)


### Bug Fixes

* **deps:** bump oxc-parser from 0.137.0 to 0.138.0 ([#120](https://github.com/geoql/doctor/issues/120)) ([f65c6f2](https://github.com/geoql/doctor/commit/f65c6f2176401736b36fe3b0eefc6c74b716c0fa))


### Documentation

* drop stale hardcoded v0.1.0 from package READMEs ([a98738f](https://github.com/geoql/doctor/commit/a98738fe778c383aba3d3460f7800b5a4db4d5a8))


### Miscellaneous

* **deps-dev:** bump @types/node from 25.9.4 to 26.1.0 ([#110](https://github.com/geoql/doctor/issues/110)) ([a9a08e5](https://github.com/geoql/doctor/commit/a9a08e5f328ab8b9905892c56edb38d8e6a7f202))
* **deps-dev:** bump knip from 6.23.0 to 6.24.0 ([#116](https://github.com/geoql/doctor/issues/116)) ([d9422d2](https://github.com/geoql/doctor/commit/d9422d2db5e827c2b8653b1802f120caa4bdd2a3))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @geoql/oxlint-plugin-nuxt-doctor bumped to 1.1.3
    * @geoql/oxlint-plugin-vue-doctor bumped to 1.2.2

## [1.4.0](https://github.com/geoql/doctor/compare/doctor-core-v1.3.3...doctor-core-v1.4.0) (2026-07-05)


### Features

* **core:** add --max-duration deadline with additive incomplete + skippedCheckReasons ([ac5894c](https://github.com/geoql/doctor/commit/ac5894c42c1ad17eeca59f153dd3ac443a539f23))
* **core:** expose frameworkDetected on ProjectInfo + JSON reporter ([01a71ae](https://github.com/geoql/doctor/commit/01a71aeb983320d29de80e0086bbf8adde64113a))
* **core:** scaffold doctor-action@v2 workflows from doctor-core ([136c488](https://github.com/geoql/doctor/commit/136c48871d21c2d8572cbf3fc6b7ddb33a40d3f6))
* react-doctor parity — frameworkDetected, ci install, --max-duration ([545bbb8](https://github.com/geoql/doctor/commit/545bbb8fc2d608e3be182dfad729edd34928f6e3))

## [1.3.3](https://github.com/geoql/doctor/compare/doctor-core-v1.3.2...doctor-core-v1.3.3) (2026-07-01)


### Bug Fixes

* **core:** exclude NESTED node_modules/dist from default scan (bare glob leaked) ([eaf6c47](https://github.com/geoql/doctor/commit/eaf6c478acf8824eb18ad400022f66c83e543d62))


### Miscellaneous

* **monorepo:** bump oxlint/knip/eslint/vite + raise audit-test timeouts for oxlint 1.72 ([b65f7bf](https://github.com/geoql/doctor/commit/b65f7bfeff602f7881707191d0b5b01866b6e3da))

## [1.3.2](https://github.com/geoql/doctor/compare/doctor-core-v1.3.1...doctor-core-v1.3.2) (2026-06-29)


### Bug Fixes

* **seo:** recognize use*Seo* wrapper composables in page rules ([248bf15](https://github.com/geoql/doctor/commit/248bf156d689b24959cde50feb31411f6b1afee3))
* **seo:** recognize use*Seo* wrapper composables in SEO rules ([6ddc83c](https://github.com/geoql/doctor/commit/6ddc83c3a2a63df61b4d7cda63f9debd9d987abe))

## [1.3.1](https://github.com/geoql/doctor/compare/doctor-core-v1.3.0...doctor-core-v1.3.1) (2026-06-28)


### Bug Fixes

* **core:** oxlint script pass honors config.exclude via ignorePatterns ([684a6fe](https://github.com/geoql/doctor/commit/684a6fe7d67f4ca525cefadb23c607fb16fca7a3))
* **dead-code:** resolve pnpm catalog: protocol deps in unlisted-dependency ([841f464](https://github.com/geoql/doctor/commit/841f46426df97b991083d9cb25da3dd6d50a8f36))
* false-positive rules + oxlint exclude support ([614d39d](https://github.com/geoql/doctor/commit/614d39d160f3527828f91fac997617bdb44647a9))


### Miscellaneous

* **monorepo:** bump vite 8.1, oxlint/oxfmt 1.71/0.56, knip 6.20, wrangler 4.105 ([828dbe6](https://github.com/geoql/doctor/commit/828dbe6b7c6e5287b7d2231b32169d59e0cdcebb))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @geoql/oxlint-plugin-nuxt-doctor bumped to 1.1.2
    * @geoql/oxlint-plugin-vue-doctor bumped to 1.2.1

## [1.3.0](https://github.com/geoql/doctor/compare/doctor-core-v1.2.1...doctor-core-v1.3.0) (2026-06-23)


### Features

* **core:** react.doctor parity — perf rules, dimension filters, sub-score ([a184d70](https://github.com/geoql/doctor/commit/a184d70d8e5edf4a6d5e1975cf5cfce394740140))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @geoql/oxlint-plugin-nuxt-doctor bumped to 1.1.1
    * @geoql/oxlint-plugin-vue-doctor bumped to 1.2.0

## [1.2.1](https://github.com/geoql/doctor/compare/doctor-core-v1.2.0...doctor-core-v1.2.1) (2026-06-21)


### Bug Fixes

* **core:** republish to align oxc-parser ^0.137.0 for CLI JSR byonm ([60a58af](https://github.com/geoql/doctor/commit/60a58af01b45dadb41842476db146db96ecc6c62))

## [1.2.0](https://github.com/geoql/doctor/compare/doctor-core-v1.1.1...doctor-core-v1.2.0) (2026-06-20)


### Features

* **core,docs:** per-rule prompt endpoints + agent playbook ([408c4dd](https://github.com/geoql/doctor/commit/408c4dd90252476cddc1c2478ade82ba4584069a))
* **core:** zod v4 config schema as single source of truth ([0cb3de1](https://github.com/geoql/doctor/commit/0cb3de11779e87ac2f542e0d66aeb6ba7565a4b2))
* **monorepo:** add security and design rule families ([eab410e](https://github.com/geoql/doctor/commit/eab410ea90ca9839de5f7648a499134409299160))


### Miscellaneous

* **deps:** bump dependencies, migrate lucide-vue-next to @lucide/vue ([f1e8f4a](https://github.com/geoql/doctor/commit/f1e8f4aa7e684ef7d8104150deee794f4ad3a204))


### Code Refactoring

* **monorepo:** migrate authored .mjs scripts to .ts and pin engines to node &gt;=24 ([ae3ec8d](https://github.com/geoql/doctor/commit/ae3ec8d9a10c8773c2d98478309b205a92b1c9ae))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @geoql/oxlint-plugin-nuxt-doctor bumped to 1.1.0
    * @geoql/oxlint-plugin-vue-doctor bumped to 1.1.0

## [1.1.1](https://github.com/geoql/doctor/compare/doctor-core-v1.1.0...doctor-core-v1.1.1) (2026-06-10)


### Bug Fixes

* **core:** [#91](https://github.com/geoql/doctor/issues/91) score/findings desync after allowedRuleIds filter ([2606aff](https://github.com/geoql/doctor/commit/2606aff02b7792372390e2d36bdb02910583947f))
* **core:** relativize pushed finding paths + point docs urls at docs.the-doctor.report ([542af7f](https://github.com/geoql/doctor/commit/542af7f4ac6bbf82b1da7303d2d9a71ef5a386e4))

## [1.1.0](https://github.com/geoql/doctor/compare/doctor-core-v1.0.1...doctor-core-v1.1.0) (2026-06-09)


### Features

* **doctor-core:** add --push mode with privacy-stripped findings ([e6dbbd6](https://github.com/geoql/doctor/commit/e6dbbd6b5e96f81638a8851880c5fdd94fa3ab98))

## [1.0.1](https://github.com/geoql/doctor/compare/doctor-core-v1.0.0...doctor-core-v1.0.1) (2026-06-05)


### Bug Fixes

* **doctor-core:** dead-code knip ignores demo workspaces (example/playground) ([75cf7b4](https://github.com/geoql/doctor/commit/75cf7b42ed0644aa32f2edcdeeb485b4e679609e))

## [1.0.0](https://github.com/geoql/doctor/compare/doctor-core-v0.1.1...doctor-core-v1.0.0) (2026-06-04)


### Features

* first stable release — audit engine, scoring, reporters, and the hybrid two-pass pipeline are now API-stable


### Bug Fixes

* **core:** inject knip entry config via args.config so auto-import/file-routed dirs are not flagged as dead code ([#85](https://github.com/geoql/doctor/issues/85))


## [0.1.1](https://github.com/geoql/doctor/compare/doctor-core-v0.1.0...doctor-core-v0.1.1) (2026-06-02)


### Documentation

* rewrite all 5 package READMEs to match shipped v0.1.0 surface ([dd56904](https://github.com/geoql/doctor/commit/dd569046aea56ba794a4e0d44bca864c51983e96))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @geoql/oxlint-plugin-nuxt-doctor bumped to 0.1.1
    * @geoql/oxlint-plugin-vue-doctor bumped to 0.1.1

## 0.1.0 (2026-06-02)


### ⚠ BREAKING CHANGES

* **doctor-core:** harden config loader per SPEC §8 ([#23](https://github.com/geoql/doctor/issues/23))
* **doctor-core:** 3-level severity + SPEC §7 √-decay score ([#19](https://github.com/geoql/doctor/issues/19))

### Features

* **core:** --fail-on=none + strict CLI validation (no silent fallback) ([8a8430c](https://github.com/geoql/doctor/commit/8a8430ceb831a26c720e535013952173a63fcd89))
* **core:** --format html reporter (self-contained, no external assets) ([dcd0f9f](https://github.com/geoql/doctor/commit/dcd0f9f88380e2affb4d52d02312b57c4fa683b3))
* **core:** real --preset infra (minimal/recommended/strict/all) ([28bb1f5](https://github.com/geoql/doctor/commit/28bb1f53555b90413a89b8711ac2cb3c2643311b))
* **core:** rule-docs scaffold + explain subcommand + SARIF fullDescription ([16332bd](https://github.com/geoql/doctor/commit/16332bd256701dcb8ceec1d38a37f0e87e6aecea))
* **deps:** vue-doctor/deps/vue-major-current ([#33](https://github.com/geoql/doctor/issues/33) sub-batch F2) ([e2b7d4d](https://github.com/geoql/doctor/commit/e2b7d4d384311dbb1cc43cbbf95309047c45b4b8))
* **doctor-core:** --verbose/--quiet observability + per-pass timings ([#29](https://github.com/geoql/doctor/issues/29)) ([b723b16](https://github.com/geoql/doctor/commit/b723b16aa73c4bb18510eb9383954a9d7f0a35ec))
* **doctor-core:** [#33](https://github.com/geoql/doctor/issues/33) sub-batch C1+C3 template/v-memo + no-inline-object-prop ([868d29a](https://github.com/geoql/doctor/commit/868d29a8a122ebd2fbcd12c016bf529086891471))
* **doctor-core:** [#33](https://github.com/geoql/doctor/issues/33) sub-batch D template-perf 2 rules ([898fcd7](https://github.com/geoql/doctor/commit/898fcd77f47113524b674fe4f3c6e1a9b368729e))
* **doctor-core:** [#33](https://github.com/geoql/doctor/issues/33) sub-batch E build-quality 4 post-checks ([2cbd57c](https://github.com/geoql/doctor/commit/2cbd57c736a22ad4c5f0dc44b3b67d56a905e55b))
* **doctor-core:** [#33](https://github.com/geoql/doctor/issues/33) sub-batch F1 deps/duplicate-vue-versions ([b4710f9](https://github.com/geoql/doctor/commit/b4710f9f16b54e26246a15c8ce1a50702ee24d81))
* **doctor-core:** [#35](https://github.com/geoql/doctor/issues/35) SARIF v2.1.0 reporter for GitHub Code Scanning ([db3b9d1](https://github.com/geoql/doctor/commit/db3b9d1d750d7ca69ac0f54b487a50f2b690bc3c))
* **doctor-core:** [#57](https://github.com/geoql/doctor/issues/57) engine-side SARIF hardening for GitHub Code Scanning ([7057abe](https://github.com/geoql/doctor/commit/7057abef4e441755c3d5a51af0384b331ecb5a22))
* **doctor-core:** add knip dead-code analysis pass ([#18](https://github.com/geoql/doctor/issues/18)) ([391e0a5](https://github.com/geoql/doctor/commit/391e0a58a01433865e5a5063341cb5a7528b7ee8))
* **doctor-core:** add no-mixed-options-and-composition-api SFC rule ([#13](https://github.com/geoql/doctor/issues/13)) ([8c7c24c](https://github.com/geoql/doctor/commit/8c7c24cb9ca6cc5070325ebee9fe21fd58f1a65c))
* **doctor-core:** add project detection + capability tokens ([#16](https://github.com/geoql/doctor/issues/16)) ([93078ca](https://github.com/geoql/doctor/commit/93078caa74f8796ebb30c820c30ecf8eac0b977c))
* **doctor-core:** agent/pretty/json reporters per SPEC §6 ([#20](https://github.com/geoql/doctor/issues/20) [#21](https://github.com/geoql/doctor/issues/21) [#22](https://github.com/geoql/doctor/issues/22)) ([844f8ec](https://github.com/geoql/doctor/commit/844f8ecda4d049c5f0bc832bfa21e9952c8c55d1))
* **doctor-core:** harden config loader per SPEC §8 ([#23](https://github.com/geoql/doctor/issues/23)) ([b9fc3df](https://github.com/geoql/doctor/commit/b9fc3df0ce589c0dd28d77b5e48c54db63444102))
* **doctor-core:** harden oxlint subprocess runner ([#17](https://github.com/geoql/doctor/issues/17)) ([760d854](https://github.com/geoql/doctor/commit/760d854dc5fe319b0349e0372a86fe307b64e031))
* **doctor-core:** hybrid two-pass audit pipeline ([427cde4](https://github.com/geoql/doctor/commit/427cde4a7e16155ed8524224c8303bb220d1ccd2)), closes [#16](https://github.com/geoql/doctor/issues/16)
* **doctor-core:** inline-disable directives + --no-respect-inline-disables ([#28](https://github.com/geoql/doctor/issues/28)) ([e8fa4ed](https://github.com/geoql/doctor/commit/e8fa4ed9229efcff239428c010504765399ac2d1))
* **nuxt:** 11 doctor-core project rules + nuxt-plugin 100% coverage ([2986d0b](https://github.com/geoql/doctor/commit/2986d0be2110a240dd08c8011e3101d3b887828c))
* **nuxt:** 3 SFC-pass + 2 cross-file nuxt rules (doctor-core) ([2d2a1aa](https://github.com/geoql/doctor/commit/2d2a1aa212c16197fec73a172bfcb079a706af1c))
* **nuxt:** nuxt-4 detection + 10 oxlint-plugin script rules ([d61cb1f](https://github.com/geoql/doctor/commit/d61cb1f66bf7010373e06015e87ef18fa6805d7e))
* **oxlint-plugin-vue-doctor:** add composition/* rules ([#33](https://github.com/geoql/doctor/issues/33) sub-batch B) ([c37a1d9](https://github.com/geoql/doctor/commit/c37a1d9d8c4477a630e57d1c1effbdf0be5ef85c))
* **packages:** scaffold doctor-core, oxlint-plugin-vue-doctor, vue-doctor ([#68](https://github.com/geoql/doctor/issues/68)) ([884a436](https://github.com/geoql/doctor/commit/884a4363fa17b7d39b7027950bf4b9f40f79d711))
* **rules:** add 3 ai-slop reactivity rules + fix bundled plugin resolution ([5e52e6a](https://github.com/geoql/doctor/commit/5e52e6acaa21e496dc81188716c6f137ee2b8f23))
* **rules:** add no-imports-from-vue-when-auto-imported ([#14](https://github.com/geoql/doctor/issues/14)) ([02768bc](https://github.com/geoql/doctor/commit/02768bc087e46a38a2c983c4eb0f7ed0daf9e45e))
* **vue-doctor:** [#38](https://github.com/geoql/doctor/issues/38) list-rules subcommand + rule registry ([2299669](https://github.com/geoql/doctor/commit/2299669527bd08ef71d64fe3754449f8722bbbde))
* **vue-doctor:** add --annotations + harden --threshold ([#30](https://github.com/geoql/doctor/issues/30)) ([7273910](https://github.com/geoql/doctor/commit/727391028cd577e1f9a644bd1b08d23baacbb1a0))
* **vue-doctor:** add --diff/--staged git scoping ([#27](https://github.com/geoql/doctor/issues/27)) ([d336fcb](https://github.com/geoql/doctor/commit/d336fcb1077dbddd68755f2b5ae92055723d1fc1))
* **vue-doctor:** add --no-lint to skip the lint passes ([#26](https://github.com/geoql/doctor/issues/26)) ([3857d46](https://github.com/geoql/doctor/commit/3857d46f3f76b7e6b2da1ec6eb997d8307ccfe6a))
* **vue-doctor:** add core/preset/output CLI flags ([#25](https://github.com/geoql/doctor/issues/25), [#26](https://github.com/geoql/doctor/issues/26), [#29](https://github.com/geoql/doctor/issues/29)) ([9010207](https://github.com/geoql/doctor/commit/9010207aeb329ce66ea2fee5054a582562f63246))


### Bug Fixes

* **core:** wire nuxt rules + repair silently-broken oxlint script pass ([ec11f9c](https://github.com/geoql/doctor/commit/ec11f9c907b7bd46d192b5ae3d6b44b1c8f787f0))
* **doctor-core:** preserve slashed rule names in oxlint code parsing ([12a3e3a](https://github.com/geoql/doctor/commit/12a3e3ab520de740ffa103580531e60f4dbb8bce))
* **rules:** make watch-without-cleanup fire in real oxlint; add e2e guard ([49a2a66](https://github.com/geoql/doctor/commit/49a2a6676f133865409b98674bf667ad08329832))


### Miscellaneous

* release main ([#79](https://github.com/geoql/doctor/issues/79)) ([df762b3](https://github.com/geoql/doctor/commit/df762b3c5cffaa52514c567d4c54dd6d9fd9bb47))
* **release:** v0.1.0-alpha.0 ([62fd9bb](https://github.com/geoql/doctor/commit/62fd9bbde387dafb1f8056f4fc00597c8e1031d6))


### Code Refactoring

* **doctor-core:** 3-level severity + SPEC §7 √-decay score ([#19](https://github.com/geoql/doctor/issues/19)) ([641a6c0](https://github.com/geoql/doctor/commit/641a6c045bbf3880bf45d0eba27908df3ea01139))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @geoql/oxlint-plugin-nuxt-doctor bumped to 0.1.0
    * @geoql/oxlint-plugin-vue-doctor bumped to 0.1.0

## [0.2.0-alpha.0](https://github.com/geoql/doctor/compare/doctor-core-v0.1.0-alpha.0...doctor-core-v0.2.0-alpha.0) (2026-05-31)


### ⚠ BREAKING CHANGES

* **doctor-core:** harden config loader per SPEC §8 ([#23](https://github.com/geoql/doctor/issues/23))
* **doctor-core:** 3-level severity + SPEC §7 √-decay score ([#19](https://github.com/geoql/doctor/issues/19))

### Features

* **core:** --fail-on=none + strict CLI validation (no silent fallback) ([8a8430c](https://github.com/geoql/doctor/commit/8a8430ceb831a26c720e535013952173a63fcd89))
* **core:** --format html reporter (self-contained, no external assets) ([dcd0f9f](https://github.com/geoql/doctor/commit/dcd0f9f88380e2affb4d52d02312b57c4fa683b3))
* **core:** real --preset infra (minimal/recommended/strict/all) ([28bb1f5](https://github.com/geoql/doctor/commit/28bb1f53555b90413a89b8711ac2cb3c2643311b))
* **core:** rule-docs scaffold + explain subcommand + SARIF fullDescription ([16332bd](https://github.com/geoql/doctor/commit/16332bd256701dcb8ceec1d38a37f0e87e6aecea))
* **deps:** vue-doctor/deps/vue-major-current ([#33](https://github.com/geoql/doctor/issues/33) sub-batch F2) ([e2b7d4d](https://github.com/geoql/doctor/commit/e2b7d4d384311dbb1cc43cbbf95309047c45b4b8))
* **doctor-core:** --verbose/--quiet observability + per-pass timings ([#29](https://github.com/geoql/doctor/issues/29)) ([b723b16](https://github.com/geoql/doctor/commit/b723b16aa73c4bb18510eb9383954a9d7f0a35ec))
* **doctor-core:** [#33](https://github.com/geoql/doctor/issues/33) sub-batch C1+C3 template/v-memo + no-inline-object-prop ([868d29a](https://github.com/geoql/doctor/commit/868d29a8a122ebd2fbcd12c016bf529086891471))
* **doctor-core:** [#33](https://github.com/geoql/doctor/issues/33) sub-batch D template-perf 2 rules ([898fcd7](https://github.com/geoql/doctor/commit/898fcd77f47113524b674fe4f3c6e1a9b368729e))
* **doctor-core:** [#33](https://github.com/geoql/doctor/issues/33) sub-batch E build-quality 4 post-checks ([2cbd57c](https://github.com/geoql/doctor/commit/2cbd57c736a22ad4c5f0dc44b3b67d56a905e55b))
* **doctor-core:** [#33](https://github.com/geoql/doctor/issues/33) sub-batch F1 deps/duplicate-vue-versions ([b4710f9](https://github.com/geoql/doctor/commit/b4710f9f16b54e26246a15c8ce1a50702ee24d81))
* **doctor-core:** [#35](https://github.com/geoql/doctor/issues/35) SARIF v2.1.0 reporter for GitHub Code Scanning ([db3b9d1](https://github.com/geoql/doctor/commit/db3b9d1d750d7ca69ac0f54b487a50f2b690bc3c))
* **doctor-core:** [#57](https://github.com/geoql/doctor/issues/57) engine-side SARIF hardening for GitHub Code Scanning ([7057abe](https://github.com/geoql/doctor/commit/7057abef4e441755c3d5a51af0384b331ecb5a22))
* **doctor-core:** add knip dead-code analysis pass ([#18](https://github.com/geoql/doctor/issues/18)) ([391e0a5](https://github.com/geoql/doctor/commit/391e0a58a01433865e5a5063341cb5a7528b7ee8))
* **doctor-core:** add no-mixed-options-and-composition-api SFC rule ([#13](https://github.com/geoql/doctor/issues/13)) ([8c7c24c](https://github.com/geoql/doctor/commit/8c7c24cb9ca6cc5070325ebee9fe21fd58f1a65c))
* **doctor-core:** add project detection + capability tokens ([#16](https://github.com/geoql/doctor/issues/16)) ([93078ca](https://github.com/geoql/doctor/commit/93078caa74f8796ebb30c820c30ecf8eac0b977c))
* **doctor-core:** agent/pretty/json reporters per SPEC §6 ([#20](https://github.com/geoql/doctor/issues/20) [#21](https://github.com/geoql/doctor/issues/21) [#22](https://github.com/geoql/doctor/issues/22)) ([844f8ec](https://github.com/geoql/doctor/commit/844f8ecda4d049c5f0bc832bfa21e9952c8c55d1))
* **doctor-core:** harden config loader per SPEC §8 ([#23](https://github.com/geoql/doctor/issues/23)) ([b9fc3df](https://github.com/geoql/doctor/commit/b9fc3df0ce589c0dd28d77b5e48c54db63444102))
* **doctor-core:** harden oxlint subprocess runner ([#17](https://github.com/geoql/doctor/issues/17)) ([760d854](https://github.com/geoql/doctor/commit/760d854dc5fe319b0349e0372a86fe307b64e031))
* **doctor-core:** hybrid two-pass audit pipeline ([427cde4](https://github.com/geoql/doctor/commit/427cde4a7e16155ed8524224c8303bb220d1ccd2)), closes [#16](https://github.com/geoql/doctor/issues/16)
* **doctor-core:** inline-disable directives + --no-respect-inline-disables ([#28](https://github.com/geoql/doctor/issues/28)) ([e8fa4ed](https://github.com/geoql/doctor/commit/e8fa4ed9229efcff239428c010504765399ac2d1))
* **oxlint-plugin-vue-doctor:** add composition/* rules ([#33](https://github.com/geoql/doctor/issues/33) sub-batch B) ([c37a1d9](https://github.com/geoql/doctor/commit/c37a1d9d8c4477a630e57d1c1effbdf0be5ef85c))
* **packages:** scaffold doctor-core, oxlint-plugin-vue-doctor, vue-doctor ([#68](https://github.com/geoql/doctor/issues/68)) ([884a436](https://github.com/geoql/doctor/commit/884a4363fa17b7d39b7027950bf4b9f40f79d711))
* **rules:** add 3 ai-slop reactivity rules + fix bundled plugin resolution ([5e52e6a](https://github.com/geoql/doctor/commit/5e52e6acaa21e496dc81188716c6f137ee2b8f23))
* **rules:** add no-imports-from-vue-when-auto-imported ([#14](https://github.com/geoql/doctor/issues/14)) ([02768bc](https://github.com/geoql/doctor/commit/02768bc087e46a38a2c983c4eb0f7ed0daf9e45e))
* **vue-doctor:** [#38](https://github.com/geoql/doctor/issues/38) list-rules subcommand + rule registry ([2299669](https://github.com/geoql/doctor/commit/2299669527bd08ef71d64fe3754449f8722bbbde))
* **vue-doctor:** add --annotations + harden --threshold ([#30](https://github.com/geoql/doctor/issues/30)) ([7273910](https://github.com/geoql/doctor/commit/727391028cd577e1f9a644bd1b08d23baacbb1a0))
* **vue-doctor:** add --diff/--staged git scoping ([#27](https://github.com/geoql/doctor/issues/27)) ([d336fcb](https://github.com/geoql/doctor/commit/d336fcb1077dbddd68755f2b5ae92055723d1fc1))
* **vue-doctor:** add --no-lint to skip the lint passes ([#26](https://github.com/geoql/doctor/issues/26)) ([3857d46](https://github.com/geoql/doctor/commit/3857d46f3f76b7e6b2da1ec6eb997d8307ccfe6a))
* **vue-doctor:** add core/preset/output CLI flags ([#25](https://github.com/geoql/doctor/issues/25), [#26](https://github.com/geoql/doctor/issues/26), [#29](https://github.com/geoql/doctor/issues/29)) ([9010207](https://github.com/geoql/doctor/commit/9010207aeb329ce66ea2fee5054a582562f63246))


### Bug Fixes

* **doctor-core:** preserve slashed rule names in oxlint code parsing ([12a3e3a](https://github.com/geoql/doctor/commit/12a3e3ab520de740ffa103580531e60f4dbb8bce))
* **rules:** make watch-without-cleanup fire in real oxlint; add e2e guard ([49a2a66](https://github.com/geoql/doctor/commit/49a2a6676f133865409b98674bf667ad08329832))


### Miscellaneous

* **release:** v0.1.0-alpha.0 ([62fd9bb](https://github.com/geoql/doctor/commit/62fd9bbde387dafb1f8056f4fc00597c8e1031d6))


### Code Refactoring

* **doctor-core:** 3-level severity + SPEC §7 √-decay score ([#19](https://github.com/geoql/doctor/issues/19)) ([641a6c0](https://github.com/geoql/doctor/commit/641a6c045bbf3880bf45d0eba27908df3ea01139))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @geoql/oxlint-plugin-vue-doctor bumped to 0.1.1-alpha.0
