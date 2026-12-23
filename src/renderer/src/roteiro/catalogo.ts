import { BUILTIN_BACKGROUNDS, BUILTIN_CHARACTERS } from '../assetCatalog'
import pecas from '../assets/pecas.json'
import { BUILTIN_SOUNDS } from '../soundCatalog'
import type { Pecas } from '../vestir'
import type { Catalogo } from './comum'

/** O que a engine oferece ao leitor e ao gravador do roteiro. */
export const CATALOGO: Catalogo = {
  fundos: BUILTIN_BACKGROUNDS,
  personagens: BUILTIN_CHARACTERS,
  sons: BUILTIN_SOUNDS,
  pecas: pecas as Pecas
}
