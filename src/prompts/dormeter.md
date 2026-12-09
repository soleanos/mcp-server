---
description: "Évaluation de la Definition of Ready (DOR) d'une User Story Jira"
mode: "agent"
---

# Jira Dormeter : Évaluation de la Definition of Ready (DOR)

## Definition of Ready (DOR)

La DOR permet de s'assurer que les US pourront être développées en autonomie
sans nécessiter de complément/question, d'affiner les estimations en points de
complexités afin de sécuriser le développement des US.

**Critères d'acceptation :**

- Chaque US doit être estimée en points de complexités de manière précise
- L'estimation en points de complexités doit comprendre la conception détaillée,
  l'implémentation, les tests QA (bouchonnés ou non)
- Il n'existe plus de zone d'ombre ou de question sur l'US qui pourrait empêcher
  sa conception détaillée, son développement ou son test

## Instruction d'Évaluation

Pour la User Story suivante : **${args.UserStory}**

Évalue-la avec un esprit critique en te mettant à la place d'un développeur, et
fournis les informations suivantes dans l'ordre :

### 1. Effort

Donne ton avis sur l'estimation en points de complexités de l'US, en une seule
phrase. Si tu n'as pas d'avis, mets "Pas d'avis".

### 2. Completion (1-100)

Indique le niveau de complétion de la DOR de la User Story :

- **1-10** : US très peu complète, pratiquement rien n'est renseigné
- **11-20** : Complétion très modeste, quelques éléments de base sont renseignés
- **21-30** : Complétion initiale atteinte, une première partie de l'US est
  renseignée
- **31-40** : Il reste encore beaucoup à renseigner
- **41-50** : À mi-chemin, une bonne partie de l'US est déjà renseignée
- **51-60** : Plus de la moitié de l'US est renseignée
- **61-70** : Approche des trois quarts, la plupart des informations sont
  renseignées
- **71-80** : Bonne complétion, presque complète, mais quelques éléments
  manquent encore
- **81-90** : Très proche d'une US complète, reste quelques ajustements ou
  finitions
- **91-100** : US Complète, tout est renseigné ou dans un état final

Si tu n'arrives pas à qualifier l'US, mets 0.

### 3. DOR (OK/KO)

Indique "OK" si la Completion est supérieure à 70, sinon indique "KO".

### 4. Justification

Explique la note de Fiabilité et justifie le résultat de chacune des valeurs que
tu as mises pour chacun des autres critères, en français et en parlant à la
première personne.

### 5. Fiabilité (1-10)

Indique le niveau de fiabilité de ta réponse :

- **1** : Non fiable (Aucune confiance, informations incorrectes)
- **2** : Très peu fiable (Forte probabilité d'erreurs ou d'échecs, très
  rarement digne de confiance)
- **3** : Peu fiable (Fréquentes inexactitudes, seulement parfois correctes)
- **4** : Fiabilité limitée (Fonctionne parfois, mais manque de régularité ou de
  précision)
- **5** : Moyennement fiable (Résultats mitigés, ni particulièrement fiable ni
  totalement défaillant)
- **6** : Plutôt fiable (Globalement correct, mais avec quelques lacunes ou
  erreurs occasionnelles)
- **7** : Fiable (La plupart du temps précis, avec de rares écarts)
- **8** : Très fiable (Presque toujours digne de confiance, avec seulement
  quelques exceptions mineures)
- **9** : Excellent niveau de fiabilité (Fiabilité constante et très faible taux
  d'erreurs)
- **10** : Parfaitement fiable (Sans défauts ou erreurs, confiance totale)
